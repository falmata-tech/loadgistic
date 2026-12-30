'use client';

import React from 'react';
import {createPortal} from 'react-dom';
import Link from 'next/link';
import {marketingLocalePage} from '@/lib/i18n/marketing-routing.js';
import {SurfaceSkeleton,type SkeletonKind} from './loading-state';
import styles from './navigation-link.module.css';

type Destination = {region:HTMLElement;tabs:boolean;kind:SkeletonKind};
const ShowDestination=React.createContext((_destination:Destination|null)=>{});

export function loadingSurface(url:URL):SkeletonKind{
  const path=marketingLocalePage(url.pathname)?.path??url.pathname;
  const view=url.searchParams.get('view');
  if(path==='/'||path==='/for-transporters')return view==='partners'?'records':'map';
  if(path==='/app/home'||path==='/app/home/vehicles'){
    if(view&&view!=='trucks'||url.searchParams.get('scope')==='retired')return 'records';
    const layout=url.searchParams.get('layout');
    return layout==='map'||path==='/app/home'&&layout!=='list'&&!url.searchParams.has('truckPage')?'map':'records';
  }
  if(path==='/app/support')return 'chat';
  if(path==='/install'&&view==='android-testing')return 'form';
  if(['/about','/terms','/privacy','/install'].includes(path))return 'article';
  if(path.endsWith('/new')||path.startsWith('/app/capacity-update/'))return 'form';
  return 'records';
}

// The root survives a mobile More menu closing. The optimistic value expires
// with the router transition, including redirects and superseding clicks.
export function NavigationFeedback({children}:{children:React.ReactNode}){
  const [pending,show]=React.useOptimistic(null as Destination|null);
  return <ShowDestination.Provider value={show}>
    {children}
    {pending&&createPortal(<div className={pending.tabs?styles.tab:styles.page}
      data-navigation-pending={pending.kind}>
      <SurfaceSkeleton kind={pending.kind} label="Loading page"/>
    </div>,pending.region)}
  </ShowDestination.Provider>;
}

export function NavigationLink({children,onNavigate,...props}:Omit<React.ComponentProps<typeof Link>,'ref'>){
  const show=React.useContext(ShowDestination);
  const anchor=React.useRef(null as HTMLAnchorElement|null);
  return <Link {...props} ref={anchor} onNavigate={(event:{preventDefault():void})=>{
    let cancelled=false;
    onNavigate?.({preventDefault(){cancelled=true;event.preventDefault();}});
    const link:HTMLAnchorElement|null=anchor.current;
    if(cancelled||!link)return;
    const url=new URL(link.href);
    if(url.pathname===location.pathname&&url.search===location.search){
      React.startTransition(()=>show(null));
      return;
    }
    const tabs=link.closest<HTMLElement>('[data-navigation-tabs]');
    // A list reset or next page stays within the results. Opening a record
    // in another route replaces the workspace, including the old search.
    const results=url.pathname===location.pathname?link.closest<HTMLElement>('[data-navigation-results]'):null;
    const region=tabs?.parentElement??results??document.querySelector('main');
    if(region)React.startTransition(()=>show({region,tabs:Boolean(tabs),kind:loadingSurface(url)}));
  }}>{children}</Link>;
}
