'use client';

import React from 'react';
import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import {Download} from 'lucide-react';
import {Text} from './localization';

type InstallPrompt=Event&{prompt:()=>Promise<{outcome:'accepted'|'dismissed'}>};
type InstallWindow=Window&{loadgisticInstallPrompt?:InstallPrompt};
const closedPlayUrl='https://play.google.com/apps/testing/com.loadgistic.app';
const playListingUrl='https://play.google.com/store/apps/details?id=com.loadgistic.app';

function takeAppInstallPrompt(){
 const source=window as InstallWindow;
 const prompt=source.loadgisticInstallPrompt;
 delete source.loadgisticInstallPrompt;
 return prompt;
}

export function AppInstallLink({className,onOpen,documentNavigation=false}:{className?:string;onOpen?:()=>void;documentNavigation?:boolean}){
 const router=useRouter();
 const pathname=usePathname();
 const NavigationLink=documentNavigation?'a':Link;
 return <NavigationLink href="/install" className={className} data-pwa-install-link="" aria-current={pathname==='/install'?'page':undefined} onClick={(event:React.MouseEvent<HTMLAnchorElement>)=>{
  onOpen?.();
  if(event.defaultPrevented||event.button!==0||event.altKey||event.metaKey||event.ctrlKey||event.shiftKey)return;
  const prompt=takeAppInstallPrompt();
  if(!prompt)return;
  event.preventDefault();
  void prompt.prompt().catch(()=>router.push('/install'));
 }}><Download aria-hidden="true"/><span><Text message="Install to desktop"/></span></NavigationLink>;
}

export function GooglePlayLink({onOpen}:{onOpen?:()=>void}){
 return <a className="google-play-link" href={closedPlayUrl} onClick={onOpen}>
  <img src="/google-play-badge.png" alt="Get it on Google Play" width={646} height={250}/>
 </a>;
}

export function AndroidInstallLinks(){
 return <section className="public-information-heading container app-install-page app-install-android stack" aria-labelledby="android-install-title">
  <h2 id="android-install-title"><Text message="Android app"/></h2>
  <div className="app-install-actions">
   <a className="button" href={closedPlayUrl}><Text message="Join Android closed testing"/></a>
   <a className="button secondary" href={playListingUrl}><Text message="Open Google Play listing"/></a>
  </div>
 </section>;
}

export function AppInstall(){
 const [prompt,setPrompt]=React.useState(null as InstallPrompt|null);
 const [installed,setInstalled]=React.useState(false);
 const [apple,setApple]=React.useState(false);
 const [busy,setBusy]=React.useState(false);

 React.useEffect(()=>{
  const sync=()=>{
   setPrompt((window as InstallWindow).loadgisticInstallPrompt??null);
   setInstalled(document.documentElement.dataset.pwaInstalled==='true');
  };
  setApple(/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1));
  sync();
  window.addEventListener('loadgistic-install-ready',sync);
  return ()=>window.removeEventListener('loadgistic-install-ready',sync);
 },[]);

 async function install(){
  if(!prompt||busy)return;
  setBusy(true);
  setPrompt(null);
  try{await takeAppInstallPrompt()?.prompt();}catch{/* The browser-menu instructions remain available. */}
  finally{setBusy(false);}
 }

 return <section className="public-information-heading container stack app-install-page" aria-busy={busy}>
  <h1><Text message="Install Loadgistic"/></h1>
  {installed?<p role="status"><Text message="Loadgistic is installed."/></p>:<>
   {prompt?<><p><Text message="Add Loadgistic to your device for quick access."/></p>
    <button type="button" className="button" onClick={()=>void install()}><Download aria-hidden="true"/><Text message="Install app"/></button></>:null}
   {!prompt&&!busy?<p><Text message={apple
    ?'In Safari, tap Share, then Add to Home Screen.'
    :'Open your browser menu and choose Install app or Add to Home screen.'}/></p>:null}
   {busy?<p role="status"><Text message="Waiting for your browser…"/></p>:null}
  </>}
 </section>;
}
