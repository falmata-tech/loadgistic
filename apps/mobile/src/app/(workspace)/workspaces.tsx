import {useLocalSearchParams} from 'expo-router';
import BusinessWorkspaces from '../../screens/business-workspaces';

export default function WorkspacesScreen(){
 const {start,continue:continuation}=useLocalSearchParams<{start?:string;continue?:string}>();
 return <BusinessWorkspaces startBusiness={start==='business'} continuation={continuation}/>;
}
