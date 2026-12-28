type Coordinate=[number,number];
type Signal={key:string;points:Coordinate[]};

// Use the selected record's current projection. An obsolete key, a menu or a
// document panel is never a reason to show stale geometry from another trip.
export function signalFocus<T extends Signal>(paths:T[],key?:string){
 const focused=key?paths.find(path=>path.key===key):undefined;
 return {focused,visible:focused?[focused]:paths};
}

// A future journey or a preferred area may be far from today's location.
// Frame just the selected signal. Keep a little room for coincident stops.
export function focusBounds(points:Coordinate[]):[number,number,number,number]|null{
 if(!points.length)return null;
 let west=Infinity,south=Infinity,east=-Infinity,north=-Infinity;
 for(const [longitude,latitude] of points){
  if(!Number.isFinite(longitude)||!Number.isFinite(latitude))return null;
  west=Math.min(west,longitude);east=Math.max(east,longitude);
  south=Math.min(south,latitude);north=Math.max(north,latitude);
 }
 return [west-.005,south-.005,east+.005,north+.005];
}
