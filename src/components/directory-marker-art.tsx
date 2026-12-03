import {directoryDriverSvg,directoryGarageSvg,directoryMarkerArt,directoryMarkerNumber,type DirectoryArtSubject} from '@/lib/directory-marker-art';
import styles from './transporter-directory.module.css';

export function directoryMarkerHtml(group:DirectoryArtSubject[],showNumber=false){
 const {garage,driver,image}=directoryMarkerArt(group);
 // The only image URL comes from the local configuration catalog. SVG paths
 // are static and the count is an integer. Names and numbers are rendered as text.
 const main=garage?directoryGarageSvg:image?'<img alt="" src="'+image+'"/>':directoryDriverSvg;
 const badge=driver&&(image||garage)?'<span class="'+styles.driverBadge+'">'+directoryDriverSvg+'</span>':'';
 const count=group.length>1?'<b class="'+styles.artCount+'">'+group.length+'</b>':'';
 const number=showNumber&&group.length===1?directoryMarkerNumber(group[0].truck?.number):'';
 const tag=number?'<span class="'+styles.pinNumber+'">'+number+'</span>':'';
 return '<span class="'+styles.artFace+'"><span class="'+styles.artMain+'">'+main+'</span>'+badge+count+tag+'</span>';
}

export function DirectoryRowArt({marker}:{marker:DirectoryArtSubject}){
 return <span className={styles.rowArt} aria-hidden="true" dangerouslySetInnerHTML={{__html:directoryMarkerHtml([marker])}}/>;
}
