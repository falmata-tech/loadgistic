// Normalize vehicle references only. Names, UUIDs and other search terms stay intact.
export function canonicalVehicleNumber(value){
 const text=typeof value==='string'?value.trim():'';
 return /^LG-(?:TRK|VEH)-/i.test(text)?'LG-VEH-'+text.slice(7).toUpperCase():text;
}

export function profileVehicleNumber(value){
 const number=canonicalVehicleNumber(value);
 return number.length<=96&&/^LG-VEH-[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(number)?number:'';
}
