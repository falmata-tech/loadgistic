/** @param {HTMLInputElement} field */
export function normalizeUsernameInput(field){
 const value=field.value.replace(/^@/,'').toLowerCase();
 if(field.value!==value)field.value=value;
}

/** Normalize a copied @username before the browser applies raw maxlength.
 * Otherwise a valid @ + maximum-length name silently loses its final letter.
 * @param {{clipboardData:Pick<DataTransfer,'getData'>,currentTarget:HTMLInputElement,preventDefault:()=>void}} event
 */
export function pasteUsername(event){
 const copied=event.clipboardData.getData('text/plain');
 if(!copied.startsWith('@'))return;
 const field=event.currentTarget,start=field.selectionStart??field.value.length,end=field.selectionEnd??start;
 const normalized=copied.slice(1).toLowerCase();
 const remaining=field.maxLength<0?normalized.length:Math.max(0,field.maxLength-field.value.length+(end-start));
 event.preventDefault();
 field.setRangeText(normalized.slice(0,remaining),start,end,'end');
 normalizeUsernameInput(field);
 field.dispatchEvent(new Event('input',{bubbles:true}));
}
