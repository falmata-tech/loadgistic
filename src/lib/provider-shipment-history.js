export function providerShipmentHistoryQuery(input={}) {
  const rawPage=typeof input.page==='string'||typeof input.page==='number'?Number(input.page):0;
  const page=Number.isSafeInteger(rawPage)&&rawPage>=1&&rawPage<=1_000_000?rawPage:1;
  const reference=typeof input.reference==='string'?input.reference.trim().toUpperCase().slice(0,40):'';
  return {page,reference};
}

export function providerShipmentHistoryParams(input={}) {
  const {page,reference}=providerShipmentHistoryQuery(input);
  const params=new URLSearchParams({page:String(page)});
  if(reference)params.set('reference',reference);
  return params;
}
