import {publicPageMetadata} from '@/lib/seo.js';

import {Text} from '@/components/localization';
import type {Metadata} from 'next';
import {FeaturedProviderSection} from '@/components/featured-provider-section';
import {PublicHeader} from '@/components/public-header';
import {getDailyFeaturedProviders} from '@/lib/public-featured.js';
import {FeaturedRetry} from '@/components/featured-retry';
import Link from 'next/link';
import {FEATURED_PUBLIC_HEADING} from '@/lib/featured-heading-presentation.js';
import {getCurrentUser} from '@/lib/auth';

export const dynamic='force-dynamic';
export const metadata:Metadata=publicPageMetadata({path:'/featured',title:FEATURED_PUBLIC_HEADING,description:'Meet featured transport providers on Loadgistic. Explore their public profiles and service coverage, then connect to grow your transport network.'});

export default async function FeaturedTransportersPage(){
  const user=await getCurrentUser();
  const hideExamples=user?.hide_examples===true;
  let featured;
  try{featured=await getDailyFeaturedProviders(undefined,{hideExamples});}
  catch(error){
    const category=error instanceof Error?error.message:'';
    if(!/^SUPABASE_(?:PUBLIC_FEATURED|PUBLIC_SPONSORS|FEATURED_(?:TRUCKS|CAPACITY|DRIVERS))_FAILED$/.test(category)
      &&category!=='SUPABASE_PUBLIC_FEATURED_SLOTS_FAILED')throw error;
    console.error(category);
    return <><PublicHeader user={user}/><main className="public-app-page featured-workspace-page"><section className="container regional-expo-shell"><h1><Text message={FEATURED_PUBLIC_HEADING}/></h1><p role="alert"><Text message="Featured is unavailable right now. Please try again."/></p><div className="actions"><FeaturedRetry/><Link className="button secondary" href="/"><Text message="Find capacity"/></Link></div></section></main></>;
  }
  return <><PublicHeader user={user}/><main className="public-app-page featured-workspace-page"><h1 className="sr-only"><Text message={FEATURED_PUBLIC_HEADING}/></h1><FeaturedProviderSection feature={featured} preservePublishedTimes={hideExamples}/></main></>;
}
