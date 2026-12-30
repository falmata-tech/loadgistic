'use client';

import React from 'react';
import {NavigationLink as ClientNavigationLink} from './navigation-link';
import {usePathname,useRouter} from 'next/navigation';
import {Download,MonitorDown,Play} from 'lucide-react';
import {androidTestingPath} from '@/lib/android-testing.js';
import {Text,useTranslation} from './localization';
import styles from './app-install.module.css';

type InstallPrompt=Event&{prompt:()=>Promise<{outcome:'accepted'|'dismissed'}>};
type InstallWindow=Window&{loadgisticInstallPrompt?:InstallPrompt};
const googlePlayWordmark='Google Play';

function takeAppInstallPrompt(){
 const source=window as InstallWindow;
 const prompt=source.loadgisticInstallPrompt;
 delete source.loadgisticInstallPrompt;
 return prompt;
}

export function AppInstallLink({className,onOpen,documentNavigation=false,androidTesting=false}:{className?:string;onOpen?:()=>void;documentNavigation?:boolean;androidTesting?:boolean}){
 const router=useRouter();
 const pathname=usePathname();
 const NavigationLink=documentNavigation?'a':ClientNavigationLink;
 return <NavigationLink href="/install" className={className} data-pwa-install-link="" aria-current={pathname==='/install'&&!androidTesting?'page':undefined} onClick={(event:React.MouseEvent<HTMLAnchorElement>)=>{
  onOpen?.();
  if(event.defaultPrevented||event.button!==0||event.altKey||event.metaKey||event.ctrlKey||event.shiftKey)return;
  const prompt=takeAppInstallPrompt();
  if(!prompt)return;
  event.preventDefault();
  void prompt.prompt().catch(()=>router.push('/install'));
 }}><Download aria-hidden="true"/><span><Text message="Install to desktop"/></span></NavigationLink>;
}

export function GooglePlayLink({onOpen,current=false,documentNavigation=false}:{onOpen?:()=>void;current?:boolean;documentNavigation?:boolean}){
 const NavigationLink=documentNavigation?'a':ClientNavigationLink;
 const {t}=useTranslation();
 return <NavigationLink className={styles.playLink} href={androidTestingPath} data-android-testing-link="" aria-current={current?'page':undefined} aria-label={t('Get it on Google Play')} onClick={onOpen}>
  <Play size={20} fill="currentColor" aria-hidden="true"/>
  <span className={styles.playCopy}><small><Text message="Get it on"/></small><strong>{googlePlayWordmark}</strong></span>
 </NavigationLink>;
}

export function AppInstall({embedded=false}:{embedded?:boolean}={}){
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

 const Heading=embedded?'h2':'h1';
 return <section className={embedded?styles.browserInstall:'public-information-heading container stack app-install-page'} aria-busy={busy}>
  <header className={embedded?styles.optionHeading:undefined}>{embedded&&<span className={styles.optionIcon}><MonitorDown aria-hidden="true"/></span>}<Heading><Text message={embedded?'Install from your browser':'Install Loadgistic'}/></Heading></header>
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
