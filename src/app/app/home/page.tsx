export const metadata={"title":"Your transport workspace","description":"Manage your vehicles, keep capacity current and coordinate agreed shipments with your partners.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {ProviderHome} from '@/components/provider-home';

export default function HomePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 return <ProviderHome searchParams={searchParams}/>;
}
