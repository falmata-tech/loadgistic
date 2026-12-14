'use client';

import {usePathname} from 'next/navigation';
import {MapWorkspaceSkeleton,SurfaceSkeleton,type SkeletonKind} from './loading-state';

function publicSurface(pathname:string|null):SkeletonKind {
  if(pathname==='/'||pathname==='/app/home'||pathname==='/app/home/market')return 'map';
  if(pathname&&['/signup','/username','/join-fleet','/apply','/delete-account'].includes(pathname))return 'form';
  if(pathname&&['/about','/terms','/privacy','/help'].includes(pathname))return 'article';
  return 'records';
}

// Authentication and the eventual shell are still unresolved here. Reserve the
// route's content geometry without inventing a signed-out header or account.
export function RouteLoading(){
  const kind=publicSurface(usePathname());
  return <main className="app-route-loading" data-loading-surface={kind}>
    {kind==='map'?<MapWorkspaceSkeleton/>:<SurfaceSkeleton kind={kind} label="Loading page"/>}
  </main>;
}

export function WorkspaceRouteLoading(){
  const pathname=usePathname()||'';
  let kind:SkeletonKind='records';
  if(['/app/business/capacity','/app/shared-capacity','/app/capacity'].includes(pathname))kind='map';
  else if(pathname.endsWith('/new')||pathname.startsWith('/app/capacity-update/'))kind='form';
  else if(pathname==='/app/support')kind='chat';
  return <div className="page workspace-route-loading" data-loading-surface={kind}>
    <SurfaceSkeleton kind={kind} label="Loading workspace"/>
  </div>;
}
