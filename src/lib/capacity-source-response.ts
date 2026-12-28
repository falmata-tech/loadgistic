/** Older Android builds accept device sources only. Preserve their feed while
 * new clients can render the example position with its own label and icon. */
export function capacitySourceResponse<T extends {items: Record<string,unknown>[]}>(
  result:T, params:URLSearchParams
):T {
  if(params.get('exampleLocations')==='1') return result;
  return {...result,items:result.items.map(item=>item.location_source!=='EXAMPLE'?item:{
    ...item,example_location_source:undefined,location_source:null,location_lat:null,location_lng:null,location_area:null,
    location_updated_at:null,location_updated_label:null,location_update_stage:null,location_is_last_reported:null,
    location_is_demo:false
  })};
}
