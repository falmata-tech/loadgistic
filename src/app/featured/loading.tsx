
import {Localized,Text} from '@/components/localization';
import {PublicHeader} from '@/components/public-header';

export default function FeaturedLoading(){return <><PublicHeader/><Localized as="main" copy={["aria-label"]} className="public-app-page featured-workspace-page featured-page-skeleton" aria-busy="true" aria-label="Daily Featured"><p className="sr-only" role="status"><Text message="Loading featured transporters"/></p><section className="container regional-expo-shell" aria-hidden="true"><div className="featured-skeleton-intro"><span/><strong/><small/></div><div className="featured-skeleton-command"><span/><span/><span/></div><div className="featured-skeleton-layout"><div className="featured-skeleton-board">{Array.from({length:6},(_,index)=><span key={index}/>)}</div><aside>{Array.from({length:3},(_,index)=><span key={index}/>)}</aside></div></section></Localized></>
}
