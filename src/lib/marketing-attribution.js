// Public campaigns can add these opaque fields in transit. They never select
// a workspace, identify a record or belong in a canonical URL or app state.
const attributionKeys=new Set([
 'utm_source','utm_medium','utm_campaign','utm_id','utm_content','utm_term',
 'utm_source_platform','utm_creative_format','utm_marketing_tactic',
 'fbclid','gclid','dclid','msclkid','ttclid','igshid','twclid','wbraid','gbraid'
]);
export function isMarketingAttribution(key){
 return attributionKeys.has(key);
}
