import {useAccountQuery} from '../hooks/account-query';
import {AppLink} from './app-link';
import {palette} from './ui';

export const practicePreferencePath='/api/mobile/account/practice';

export function PracticeLink(){
 return <AppLink href="/practice" message="Practice workspace" style={{minHeight:44,paddingVertical:12,color:palette.blue,fontWeight:'700'}}/>;
}

export function PracticeEntry(){
 const query=useAccountQuery<{hidden:boolean}>(practicePreferencePath);
 return !query.loading&&!query.refreshing&&!query.error&&query.data?.hidden===false?<PracticeLink/>:null;
}
