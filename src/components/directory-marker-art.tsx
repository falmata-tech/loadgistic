import {directoryClusterRoleSvg,directoryClusterStyle,directoryDriverSvg,directoryGarageSvg,directoryMarkerArt,directoryMarkerNumber,type DirectoryArtSubject} from '@/lib/directory-marker-art';
import styles from './transporter-directory.module.css';

export function directoryMarkerHtml(group:DirectoryArtSubject[],showNumber=false,translate:(label:string)=>string=label=>label){
 const {garage,driver,image}=directoryMarkerArt(group);
 const category=directoryClusterStyle(garage,showNumber);
 if(group.length>1){
  const role=translate(category.label);
  const roleText=Array.from(role).length<=9&&/^[\p{L}\p{M} ]+$/u.test(role)?role:
   directoryClusterRoleSvg[category.label as keyof typeof directoryClusterRoleSvg];
  const shape=category.round?styles.vehicleCluster:styles.fleetCluster;
  return '<span class="'+styles.artFace+'"><span class="'+styles.clusterFace+' '+shape+'" style="--cluster-fill:'+category.fill+';--cluster-ring:'+category.ring+'"><b>'+group.length+'</b><small>'+roleText+'</small></span></span>';
 }
 // The only image URL comes from the local configuration catalog. SVG paths
 // are static and the count is an integer. Names and numbers are rendered as text.
 const main=garage?directoryGarageSvg:image?'<img alt="" src="'+image+'"/>':directoryDriverSvg;
 const badge=driver&&image?'<span class="'+styles.driverBadge+'">'+directoryDriverSvg+'</span>':'';
 const number=showNumber&&group.length===1?directoryMarkerNumber(group[0].truck?.number):'';
 const tag=number?'<span class="'+styles.pinNumber+'">'+number+'</span>':'';
 return '<span class="'+styles.artFace+'" style="--directory-accent:'+category.fill+'"><span class="'+styles.artMain+(garage?' '+styles.garageFace:'')+'">'+main+'</span>'+badge+tag+'</span>';
}

export function DirectoryRowArt({marker}:{marker:DirectoryArtSubject}){
 return <span className={styles.rowArt} aria-hidden="true" dangerouslySetInnerHTML={{__html:directoryMarkerHtml([marker])}}/>;
}
