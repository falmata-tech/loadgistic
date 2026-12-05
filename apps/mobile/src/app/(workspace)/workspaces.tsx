import {useLocalSearchParams} from 'expo-router';
import BusinessWorkspaces from '../../screens/business-workspaces';

export default function WorkspacesScreen(){
 const {start,from,continue:continuation}=useLocalSearchParams<{start?:string;from?:string;continue?:string}>();
 return <BusinessWorkspaces startBusiness={start==='business'} continuation={from==='app-link'?undefined:continuation} customerContinuation={from==='app-link'?continuation:undefined}/>;
}
