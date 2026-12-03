type Frame={left:number;top:number;width:number;height:number};
/** Keep a nearby map's center when a readable dialog fits, including on a scrolling profile. */
export function capacityDetailFrame(host:Frame,viewport:{width:number;height:number}):Frame{
 const width=Math.min(viewport.width,Math.max(host.width,Math.min(300,viewport.width)));
 const left=Math.max(0,Math.min(viewport.width-width,host.left));
 const minHalf=Math.min(220,viewport.height/2);
 const center=Math.max(minHalf,Math.min(viewport.height-minHalf,host.top+host.height/2));
 const height=2*Math.min(center,viewport.height-center);
 return {left,top:center-height/2,width,height};
}
