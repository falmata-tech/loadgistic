export const metadata={"title":"Manage vehicles and drivers","description":"Manage your vehicles, driver assignments, location sources and shared capacity.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {ProviderHome} from '@/components/provider-home';

export default function ProviderVehiclesPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 return <ProviderHome requested="vehicles" searchParams={searchParams}/>;
}
