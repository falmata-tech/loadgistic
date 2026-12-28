// The verifier inserts a new report. UPDATE-only invalidation triggers cannot
// clear the source report's attributed partial-space estimate on an INSERT.
export function offDutyFixture(capacity,id,reportedAt){
  const report={...capacity,id,status:'OFF_DUTY',market_status:'OFF_DUTY',
    available_percent:0,available_percent_reported_at:null,
    available_percent_reported_by:null,available_percent_reported_driver_id:null,
    accepts_full_load:false,accepts_partial_load:false,
    accepts_multi_pick:false,accepts_multi_drop:false,accepts_multi_stop:false,
    updated_at:reportedAt,expires_at:reportedAt};
  for(const column of ['origin_geog','destination_geog','current_origin_geog','current_destination_geog','location_geog','map_envelope']){
    delete report[column];
  }
  return report;
}
