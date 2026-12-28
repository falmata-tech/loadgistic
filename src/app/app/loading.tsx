'use client';

import {usePathname} from 'next/navigation';
import {SurfaceSkeleton,type SkeletonKind} from '@/components/loading-state';

export default function WorkspaceRouteLoading(){
  const pathname=usePathname()||'';
  let kind:SkeletonKind='records';
  if(['/app/business/capacity','/app/shared-capacity','/app/capacity'].includes(pathname))kind='map';
  else if(pathname.endsWith('/new')||pathname.startsWith('/app/capacity-update/'))kind='form';
  else if(pathname==='/app/support')kind='chat';
  return <div className="page workspace-route-loading" data-loading-surface={kind}>
    <SurfaceSkeleton kind={kind} label="Loading workspace"/>
  </div>;
}
