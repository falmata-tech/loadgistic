// Normalize vehicle references only. Names, UUIDs and other search terms stay intact.
export function canonicalVehicleNumber(value){
 const text=typeof value==='string'?value.trim():'';
 return /^LG-(?:TRK|VEH)-/i.test(text)?'LG-VEH-'+text.slice(7).toUpperCase():text;
}

export function profileVehicleNumber(value){
 const number=canonicalVehicleNumber(value);
 return number.length<=96&&/^LG-VEH-[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(number)?number:'';
}

// A vehicle profile is scoped to its published transporter and audience, even
// when its original report has been superseded by a new authorized report.
export function matchesProfileVehicle(row,provider,number,example){
 if(!provider || row?.provider_handle!==provider || (example && row.account_is_demo!==true))return false;
 if(!number)return true;
 const wanted=profileVehicleNumber(number);
 return Boolean(wanted)&&profileVehicleNumber(row.platform_number)===wanted;
}
