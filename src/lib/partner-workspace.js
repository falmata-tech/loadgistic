function partnerQuery(value) {
 return typeof value==='string'?value.trim().slice(0,120):'';
}
export function privatePartnersHref(view='connections',query='',workspaceId='') {
 const params=new URLSearchParams({view:'private',partners:view==='find'?'find':'connections'});
 if(workspaceId)params.set('workspace',workspaceId);
 const term=partnerQuery(query);
 if(view==='find'&&term)params.set('partnerQuery',term);
 return '/?'+params;
}
export function partnerApiPath(path,workspace) {
 if(!workspace)return path;
 const params=new URLSearchParams({workspaceId:workspace.id,membershipRevision:String(workspace.membershipRevision)});
 return path+(path.includes('?')?'&':'?')+params;
}
