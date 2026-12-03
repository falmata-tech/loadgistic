import {directoryClusterRoleSvg,directoryClusterStyle,directoryDriverSvg,directoryGarageSvg,directoryMarkerArt,directoryMarkerNumber,type DirectoryArtSubject} from '@/lib/directory-marker-art';
import styles from './transporter-directory.module.css';

export function directoryMarkerHtml(group:DirectoryArtSubject[],showNumber=false,translate:(label:string)=>string=label=>label){
 const {garage,driver,image}=directoryMarkerArt(group);
 if(group.length>1){
  const cluster=directoryClusterStyle(garage,showNumber),role=translate(cluster.label);
  const roleText=Array.from(role).length<=9&&/^[\p{L}\p{M} ]+$/u.test(role)?role:
   directoryClusterRoleSvg[cluster.label as keyof typeof directoryClusterRoleSvg];
  const shape=cluster.round?styles.vehicleCluster:styles.fleetCluster;
  return '<span class="'+styles.artFace+'"><span class="'+styles.clusterFace+' '+shape+'" style="--cluster-fill:'+cluster.fill+';--cluster-ring:'+cluster.ring+'"><b>'+group.length+'</b><small>'+roleText+'</small></span></span>';
 }
 // The only image URL comes from the local configuration catalog. SVG paths
 // are static and the count is an integer. Names and numbers are rendered as text.
 const main=garage?directoryGarageSvg:image?'<img alt="" src="'+image+'"/>':directoryDriverSvg;
 const badge=driver&&image?'<span class="'+styles.driverBadge+'">'+directoryDriverSvg+'</span>':'';
 const number=showNumber&&group.length===1?directoryMarkerNumber(group[0].truck?.number):'';
 const tag=number?'<span class="'+styles.pinNumber+'">'+number+'</span>':'';
 return '<span class="'+styles.artFace+'"><span class="'+styles.artMain+'">'+main+'</span>'+badge+tag+'</span>';
}

export function DirectoryRowArt({marker}:{marker:DirectoryArtSubject}){
 return <span className={styles.rowArt} aria-hidden="true" dangerouslySetInnerHTML={{__html:directoryMarkerHtml([marker])}}/>;
}
