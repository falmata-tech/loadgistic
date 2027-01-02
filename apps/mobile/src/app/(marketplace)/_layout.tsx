import {Stack} from 'expo-router';
import {NavigationShell} from '../../components/navigation-shell';
import {GuestExampleScope} from '../../components/guest-example-scope';
export const unstable_settings={initialRouteName:'index'};
export default function AreaLayout(){return <NavigationShell><GuestExampleScope><Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:'#fff'}}}/></GuestExampleScope></NavigationShell>;}
