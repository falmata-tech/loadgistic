const previewLength=220;

export function providerStory(value){
 const full=typeof value==='string'?value.trim():'';
 const text=full.replace(/\s+/gu,' '),characters=Array.from(text);
 if(characters.length<=previewLength)return {preview:text,full:''};
 const excerpt=characters.slice(0,previewLength).join('');
 const wordBoundary=excerpt.lastIndexOf(' ');
 const preview=wordBoundary>previewLength/2?excerpt.slice(0,wordBoundary):excerpt;
 return {preview:preview.trimEnd()+'…',full};
}
