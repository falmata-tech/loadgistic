import {dispatchEligibility,staffCanDispatch,type DispatchWorkspace} from '../api/dispatch-permission';
import {useAccountQuery} from './account-query';
import {useForegroundRefresh} from './foreground-refresh';

// Fetch the extra grant only for otherwise-eligible staff. Ordinary map
// browsing and tracking reads continue even if the grant cannot be loaded.
export function useDispatchPermission(workspace?:DispatchWorkspace|null){
 const scope=dispatchEligibility(workspace);
 const query=useAccountQuery<unknown>(scope==='staff'&&workspace?
  '/api/tracking/dispatch-access?workspaceId='+workspace.id:null);
 useForegroundRefresh(query.refresh,scope==='staff',60000);
 return {
  allowed:scope==='manager'||(scope==='staff'&&!query.error&&staffCanDispatch(query.data)),
  loading:scope==='staff'&&query.loading,
  unavailable:scope==='staff'&&!query.loading&&(!!query.error||!query.data),
  reload:query.reload,
 };
}
