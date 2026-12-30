import {SurfaceSkeleton} from './loading-state';

// Account-entry routes have no resolved role yet. Give the page its shape
// without inventing a signed-in workspace or showing the previous account.
export function AccountEntryLoading({kind}:{kind:'form'|'records'}){
  return <main className="app-route-loading" data-loading-surface={kind}>
    <SurfaceSkeleton kind={kind} label="Loading page"/>
  </main>;
}
