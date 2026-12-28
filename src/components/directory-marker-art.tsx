import {directoryCabinSvg,directoryClusterRoleSvg,directoryClusterStyle,directoryDriverSvg,directoryGarageSvg,directoryMarkerArt,directoryMarkerNumber,type DirectoryArtSubject} from '@/lib/directory-marker-art';
import styles from './transporter-directory.module.css';

export function directoryMarkerHtml(group:DirectoryArtSubject[],showNumber=false,translate:(label:string)=>string=label=>label,selected=false,expanded=false){
 const {garage,driver,vehicle,image}=directoryMarkerArt(group);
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
 const main=garage?directoryGarageSvg:driver?directoryDriverSvg:image?'<img alt="" src="'+image+'"/>':directoryCabinSvg;
 const badge=vehicle&&image?'<span class="'+styles.driverBadge+'">'+directoryCabinSvg+'</span>':'';
 const number=showNumber&&group.length===1?directoryMarkerNumber(group[0].truck?.number):'';
 const tag=number?'<span class="'+styles.pinNumber+'">'+number+'</span>':'';
 const close=selected?'<span class="'+styles.markerClose+(vehicle?' '+styles.vehicleClose:'')+'" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="m3 3 6 6m0-6-6 6"/></svg></span>':'';
 return '<span'+(expanded?' data-directory-member':'')+' class="'+styles.artFace+(selected?' '+styles.selectedArt:'')+'" style="--directory-accent:'+category.fill+'"><span class="'+styles.artMain+(garage?' '+styles.garageFace:'')+'">'+main+'</span>'+badge+tag+close+'</span>';
}

export function DirectoryRowArt({marker}:{marker:DirectoryArtSubject}){
 return <span className={styles.rowArt} aria-hidden="true" dangerouslySetInnerHTML={{__html:directoryMarkerHtml([marker])}}/>;
}
