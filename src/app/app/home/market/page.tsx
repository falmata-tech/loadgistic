export const metadata={"title":"Discover Transporters","description":"Discover transport providers and their published service coverage.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import {ProviderHome} from '@/components/provider-home';

export default function ProviderMarketPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 return <ProviderHome requested="market" searchParams={searchParams}/>;
}
