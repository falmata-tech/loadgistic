/** Translate only the application's generated prefix; place labels and custom text stay intact.
 * @param {string} area
 * @param {(message:string,values?:Record<string,string|number>)=>string} t
 */
export function locationAreaLabel(area,t) {
 if(area==='Around current device area')return t('Approximate area');
 const place=area.match(/^Around (.+)$/)?.[1];
 return place?t('Around {place}',{place}):area;
}
