const MAX_CLUSTER_MEMBERS=8;
const MAX_VISUAL_OFFSET_PX=32;

const PART_VISUAL_OFFSETS=[
  [0,0],
  [-12,-12],
  [12,-12],
  [-12,12],
  [12,12],
  [-20,0],
  [20,0],
  [0,-20],
  [0,20],
  [-20,-12],
  [20,-12],
  [-20,12],
  [20,12]
];

export function capacityClusterCellSize(zoom,compact=false){
  // Leave room for two 48 px status circles and the map controls at country
  // scale. Open smaller groups on the way down to a city.
  if(compact&&zoom<=7)return zoom<=6?160:104;
  if(zoom<=6)return 64;
  if(zoom<=8)return 72;
  return 88;
}

function markerStatus(status){
  return ['PARTIAL','EMPTY','FULL'].includes(status)?status:null;
}

function stableEntryOrder(first,second){
  return first.y-second.y||first.x-second.x||first.lat-second.lat||first.lng-second.lng||(first.id<second.id?-1:first.id>second.id?1:0);
}

// Identical source points cannot separate at any zoom. Splitting their overflow
// into many eight-member markers makes the counted targets cover one another.
// Keep one scrollable chooser for that exact point; ordinary nearby positions
// retain their bounded parts and can still separate as the user zooms.
function markerParts(bucket){
  const byPoint=new Map();
  for(const entry of bucket){
    const key=JSON.stringify([entry.lat,entry.lng,entry.x,entry.y]);
    const members=byPoint.get(key);
    if(members)members.push(entry);else byPoint.set(key,[entry]);
  }
  const overflow=new Set();
  const parts=[];
  for(const members of byPoint.values())if(members.length>MAX_CLUSTER_MEMBERS){
    parts.push(members);for(const member of members)overflow.add(member);
  }
  const ordinary=bucket.filter(member=>!overflow.has(member));
  for(let start=0;start<ordinary.length;start+=MAX_CLUSTER_MEMBERS)parts.push(ordinary.slice(start,start+MAX_CLUSTER_MEMBERS));
  return parts.sort((first,second)=>stableEntryOrder(first[0],second[0]));
}

function boundedOffset(x,y){
  const length=Math.hypot(x,y);
  if(length<=MAX_VISUAL_OFFSET_PX)return{x,y};
  const scale=MAX_VISUAL_OFFSET_PX/length;
  return{x:x*scale,y:y*scale};
}

function separateNearbyGroups(groups){
  const collisionSize=64;
  const buckets=new Map();
  for(const group of groups){
    const cellX=Math.floor(group.projectedAnchor.x/collisionSize);
    const cellY=Math.floor(group.projectedAnchor.y/collisionSize);
    const key=`${cellX}:${cellY}`;
    const bucket=buckets.get(key);
    if(bucket)bucket.push(group);else buckets.set(key,[group]);
  }
  return groups.map(group=>{
    const centerX=group.projectedAnchor.x+group.visualOffset.x;
    const centerY=group.projectedAnchor.y+group.visualOffset.y;
    const cellX=Math.floor(group.projectedAnchor.x/collisionSize);
    const cellY=Math.floor(group.projectedAnchor.y/collisionSize);
    let nearest=null;
    let nearestDistance=Number.POSITIVE_INFINITY;
    for(let x=cellX-1;x<=cellX+1;x+=1){
      for(let y=cellY-1;y<=cellY+1;y+=1){
        for(const candidate of buckets.get(`${x}:${y}`)||[]){
          if(candidate===group)continue;
          const otherX=candidate.projectedAnchor.x+candidate.visualOffset.x;
          const otherY=candidate.projectedAnchor.y+candidate.visualOffset.y;
          const deltaX=centerX-otherX,deltaY=centerY-otherY;
          if(Math.abs(deltaX)>=collisionSize||Math.abs(deltaY)>=collisionSize)continue;
          const distance=Math.hypot(deltaX,deltaY);
          // Prefer the other status: repelling a closer same-status group can
          // otherwise move this label directly into an Empty/Partial neighbor.
          const opposite=candidate.status!==group.status;
          const nearestOpposite=nearest?.groupStatus!==undefined&&nearest.groupStatus!==group.status;
          if(!nearest||(opposite&&!nearestOpposite)||(opposite===nearestOpposite&&distance<nearestDistance)){
            nearest={deltaX,deltaY,groupStatus:candidate.status,groupKey:candidate.key};nearestDistance=distance;
          }
        }
      }
    }
    if(!nearest)return group;
    let directionX=0,directionY=0;
    if(Math.abs(nearest.deltaX)>=Math.abs(nearest.deltaY)){
      directionX=nearest.deltaX===0?(group.status!==nearest.groupStatus?(group.status==='EMPTY'?-1:1):(group.key<nearest.groupKey?-1:1)):Math.sign(nearest.deltaX);
    }else directionY=Math.sign(nearest.deltaY)||1;
    return{...group,visualOffset:boundedOffset(group.visualOffset.x+directionX*MAX_VISUAL_OFFSET_PX,group.visualOffset.y+directionY*MAX_VISUAL_OFFSET_PX)};
  });
}

// The initial separation considers original anchors. Its independent shifts can
// cross and leave opposite status labels overlapping. Resolve against the final
// positions, within the same small display radius and neighboring screen cells.
function separateStatusLabels(groups){
  const placed=groups.map(group=>({...group,visualOffset:{...group.visualOffset}}));
  const bucketSize=128;
  const buckets=new Map();
  for(const group of placed){
    const key=`${Math.floor(group.projectedAnchor.x/bucketSize)}:${Math.floor(group.projectedAnchor.y/bucketSize)}`;
    const bucket=buckets.get(key)||[];bucket.push(group);buckets.set(key,bucket);
  }
  const offsets=[];
  for(const radius of [16,MAX_VISUAL_OFFSET_PX])for(let step=0;step<16;step++){
    const angle=step*Math.PI/8;offsets.push({x:radius*Math.cos(angle),y:radius*Math.sin(angle)});
  }
  for(let pass=0;pass<3;pass++){
    let changed=false;
    for(const group of placed){
      const cellX=Math.floor(group.projectedAnchor.x/bucketSize),cellY=Math.floor(group.projectedAnchor.y/bucketSize);
      const neighbors=[];
      for(let x=cellX-1;x<=cellX+1;x++)for(let y=cellY-1;y<=cellY+1;y++){
        for(const other of buckets.get(`${x}:${y}`)||[])if(other!==group&&other.status!==group.status)neighbors.push(other);
      }
      const overlap=offset=>neighbors.reduce((sum,other)=>{
        const dx=Math.abs(group.projectedAnchor.x+offset.x-other.projectedAnchor.x-other.visualOffset.x);
        const dy=Math.abs(group.projectedAnchor.y+offset.y-other.projectedAnchor.y-other.visualOffset.y);
        return sum+Math.max(0,44-dx)*Math.max(0,18-dy);
      },0);
      let best=group.visualOffset,bestScore=overlap(best);
      if(!bestScore)continue;
      for(const offset of offsets){
        const score=overlap(offset);
        if(score<bestScore){best=offset;bestScore=score;if(!score)break;}
      }
      if(best!==group.visualOffset){group.visualOffset=best;changed=true;}
    }
    if(!changed)break;
  }
  return placed;
}

/**
 * Groups projected capacity markers in global pixel cells. The caller supplies
 * world-pixel coordinates (Leaflet `project`), so panning cannot change cell
 * membership. Geographic coordinates remain the authoritative marker anchor;
 * the small visual offset is only for separating status/overflow labels.
 *
 * @param {Array<{id:string,status:string,lat:number,lng:number,x:number,y:number}>} entries
 * @param {number} zoom
 * @param {boolean} [compact] The map itself has a short or narrow frame.
 */
export function buildCapacityMarkerGroups(entries,zoom,compact=false){
  const cellSize=capacityClusterCellSize(zoom,compact);
  const overview=compact&&zoom<=7;
  const buckets=new Map();
  const statusesByCell=new Map();

  for(const candidate of entries){
    const values=[candidate.lat,candidate.lng,candidate.x,candidate.y];
    if(!candidate.id||values.some(value=>!Number.isFinite(value)))continue;
    const status=markerStatus(candidate.status);
    if(!status)continue;
    const cellX=Math.floor(candidate.x/cellSize);
    const cellY=Math.floor(candidate.y/cellSize);
    const cellKey=`${cellX}:${cellY}`;
    const bucketKey=`${status}:${cellKey}`;
    const entry={id:candidate.id,status,lat:candidate.lat,lng:candidate.lng,x:candidate.x,y:candidate.y,cellX,cellY,cellKey};
    const bucket=buckets.get(bucketKey);
    if(bucket)bucket.push(entry);else buckets.set(bucketKey,[entry]);
    const statuses=statusesByCell.get(cellKey);
    if(statuses)statuses.add(status);else statusesByCell.set(cellKey,new Set([status]));
  }

  const groups=[];
  for(const [bucketKey,bucket] of buckets){
    bucket.sort(stableEntryOrder);
    // At this scale a click zooms into the region. Splitting a dense cell
    // into several counts at the same town hides other selectable vehicles.
    // Return to bounded groups on zoom, keeping the same input coordinates.
    const parts=overview?[bucket]:markerParts(bucket),partCount=parts.length;
    for(let part=0;part<partCount;part+=1){
      const members=parts[part];
      let lat=0,lng=0,x=0,y=0;
      const memberIds=[];
      for(const member of members){lat+=member.lat;lng+=member.lng;x+=member.x;y+=member.y;memberIds.push(member.id);}
      const coincidentOverflow=members.length>MAX_CLUSTER_MEMBERS&&(!overview||members.every(member=>
        member.lat===members[0].lat&&member.lng===members[0].lng));
      const anchor=coincidentOverflow?{lat:members[0].lat,lng:members[0].lng}:{lat:lat/members.length,lng:lng/members.length};
      const projectedAnchor=coincidentOverflow?{x:members[0].x,y:members[0].y}:{x:x/members.length,y:y/members.length};
      const baseOffset=PART_VISUAL_OFFSETS[part%PART_VISUAL_OFFSETS.length];
      const statusCount=statusesByCell.get(members[0].cellKey).size;
      // Keep unlike statuses individually readable when they occupy the same
      // market cell. This is a display-only offset: the geographic anchor and
      // cluster membership stay tied to the declared truck coordinates.
      const thirdAnchor=statusCount===3&&members[0].status==='FULL';
      const offsetY=thirdAnchor?-MAX_VISUAL_OFFSET_PX:baseOffset[1];
      const statusOffset=statusCount>1?(members[0].status==='EMPTY'?-32:32):0;
      const maximumX=Math.sqrt(Math.max(0,MAX_VISUAL_OFFSET_PX**2-offsetY**2));
      const offsetX=Math.max(-maximumX,Math.min(maximumX,baseOffset[0]+statusOffset));
      groups.push({
        key:`${bucketKey}:${part}:${memberIds.join(':')}`,
        cellKey:members[0].cellKey,
        status:members[0].status,
        memberIds,
        anchor,
        projectedAnchor,
        visualOffset:{x:offsetX,y:offsetY},
        part,
        partCount
      });
    }
  }

  groups.sort((first,second)=>first.projectedAnchor.y-second.projectedAnchor.y||first.projectedAnchor.x-second.projectedAnchor.x||(first.status<second.status?-1:first.status>second.status?1:0)||first.part-second.part||(first.key<second.key?-1:first.key>second.key?1:0));
  return separateStatusLabels(separateNearbyGroups(groups));
}

export {MAX_CLUSTER_MEMBERS,MAX_VISUAL_OFFSET_PX};

/** Own-fleet asset view includes vehicles that have no saleable space report.
 * Keep those neutral groups separate without changing marketplace eligibility.
 */
export function buildFleetCapacityMarkerGroups(entries,zoom,compact=false){
 const available=entries.filter(entry=>['EMPTY','PARTIAL','FULL'].includes(entry.status));
 const other=entries.filter(entry=>!['EMPTY','PARTIAL','FULL'].includes(entry.status)).map(entry=>({...entry,status:'FULL'}));
 const groups=[...buildCapacityMarkerGroups(available,zoom,compact),...buildCapacityMarkerGroups(other,zoom,compact).map(group=>({...group,key:'fleet-other:'+group.key,status:'OFF_DUTY'}))];
 return separateStatusLabels(separateNearbyGroups(groups));
}
