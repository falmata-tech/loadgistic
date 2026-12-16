'use client';
import React from 'react';
import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import {FileText,LockKeyhole,MoreHorizontal,X} from 'lucide-react';
import {marketingLanguagePath,marketingLocalePage} from '../lib/i18n/marketing-routing.js';
import {Localized,Text} from './localization';
import {aboutDestination,activeSiteDestination,memberDestinations,phonePrimaryDestinations,publicDestinations,visitorDestinations,visitorUtilities,type SiteDestination,type SiteNavigationUser} from './site-navigation';
import {AppInstallLink,GooglePlayLink} from './app-install';
import styles from './public-navigation.module.css';

function keepMenuTabInside(event:React.KeyboardEvent<HTMLDialogElement>){
 if(event.key!=='Tab'||event.ctrlKey||event.altKey||event.metaKey)return;
 const menu=event.currentTarget;
 const items=Array.from(menu.querySelectorAll<HTMLElement>('a[href],button:not(:disabled)'))
  .filter(item=>item.tabIndex>=0&&item.getClientRects().length>0);
 const first=items[0],last=items.at(-1),current=document.activeElement;
 if(!first||!last)return;
 if(!menu.contains(current)||(event.shiftKey?current===first:current===last)){
  event.preventDefault();
  (event.shiftKey?last:first).focus();
 }
}

export function PublicMobileNav({user,documentNavigation=false,androidTesting=false}:{user:SiteNavigationUser|null;documentNavigation?:boolean;androidTesting?:boolean}){
 const NavigationLink=documentNavigation?'a':Link;
 const pathname=usePathname(),router=useRouter(),active=activeSiteDestination(pathname,user),[menuOpen,setMenuOpen]=React.useState(false),[ready,setReady]=React.useState(false);
 const privateItems=memberDestinations(user),primary=phonePrimaryDestinations(user);
 const workItems=privateItems.filter(item=>!['support','account'].includes(item.key));
 const utilityItems=privateItems.filter(item=>['support','account'].includes(item.key));
 const primaryKeys=new Set(primary.map(item=>item.key));
 const moreWork=workItems.filter(item=>!primaryKeys.has(item.key));
 const provider=['DRIVER','TRANSPORTER'].includes(user?.role||'');
 const customer=user?.role==='CUSTOMER';
 const menu=React.useRef(null as HTMLDialogElement|null),menuTrigger=React.useRef(null as HTMLButtonElement|null),currentPath=React.useRef(pathname);
 currentPath.current=pathname;
 const morePublic=user?publicDestinations.filter(item=>!(provider&&item.key==='capacity')&&!primaryKeys.has(item.key)):visitorUtilities;
 const moreUtility=utilityItems.filter(item=>!primaryKeys.has(item.key));
 const moreActive=!primaryKeys.has(active)&&[...moreWork,...morePublic,...moreUtility,aboutDestination].some(item=>item.key===active);
 const marketingLocale=!user?marketingLocalePage(pathname)?.locale:undefined;
 React.useEffect(()=>{if(pathname==='/'&&window.location.hash==='#featured-providers')router.replace('/featured');},[pathname,router]);
 React.useEffect(()=>{setMenuOpen(false);},[pathname]);
 React.useEffect(()=>{setReady(true);},[]);
 React.useEffect(()=>{
  if(!menuOpen||!menu.current)return;
  const element=menu.current,openedPath=pathname,previousOverflow=document.body.style.overflow;
  element.showModal();document.body.style.overflow='hidden';
  return()=>{
   if(element.open)element.close();
   document.body.style.overflow=previousOverflow;
   if(currentPath.current===openedPath&&menuTrigger.current?.isConnected)menuTrigger.current.focus({preventScroll:true});
  };
 },[menuOpen]);
 const link=(item:SiteDestination)=><NavigationLink key={item.key} href={marketingLocale?marketingLanguagePath(item.href,marketingLocale):item.href} className={active===item.key?'active':undefined} aria-current={active===item.key?'page':undefined} onClick={(event:React.MouseEvent<HTMLAnchorElement>)=>{
  if(item.key==='my-work'&&(pathname==='/app/home'||pathname==='/app/home/vehicles'&&!user?.drivesTruck)&&!event.defaultPrevented&&event.button===0&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&(!event.currentTarget.target||event.currentTarget.target==='_self'))event.preventDefault();
  setMenuOpen(false);
 }}><item.icon aria-hidden="true"/><span><Text message={item.label}/></span></NavigationLink>;
 const installLink=<AppInstallLink documentNavigation={documentNavigation} androidTesting={androidTesting} onOpen={()=>setMenuOpen(false)}/>;
 return <>
  <Localized as="nav" copy={["aria-label"]} className={`public-workspace-nav ${styles.rail}`} aria-label="Site navigation">
   {!user?<>{visitorDestinations.map(item=>link(item))}<div className={styles.visitorUtilities}>{visitorUtilities.map(item=>link(item))}</div></>:<>
   {customer?link(publicDestinations[0]):null}
   {workItems.map(item=>link(item))}
   {workItems.length?<div className={styles.group} aria-hidden="true"/>:null}
   {publicDestinations.filter(item=>item.key!=='capacity'||!provider&&!customer).map(item=>link(item))}
   {utilityItems.length?<div className={styles.group} aria-hidden="true"/>:null}
   {utilityItems.map(item=>link(item))}
   {link(aboutDestination)}
   </>}
   <div className={styles.legal}>{installLink}<GooglePlayLink current={androidTesting}/><NavigationLink href="/privacy" aria-current={pathname==='/privacy'?'page':undefined}><LockKeyhole aria-hidden="true"/><span><Text message="Privacy"/></span></NavigationLink><NavigationLink href="/terms" aria-current={pathname==='/terms'?'page':undefined}><FileText aria-hidden="true"/><span><Text message="Terms"/></span></NavigationLink></div>
  </Localized>
  <Localized as="nav" copy={["aria-label"]} className="public-mobile-nav" aria-label="Mobile navigation">
   {primary.map(item=>link(item))}
   <button ref={menuTrigger} type="button" className={menuOpen||moreActive?'active':''} aria-current={moreActive?'page':undefined} aria-expanded={menuOpen} aria-controls="site-more-menu" aria-haspopup="dialog" disabled={!ready} onClick={()=>setMenuOpen(true)}><MoreHorizontal aria-hidden="true"/><span><Text message="More"/></span></button>
  </Localized>
  {menuOpen?<Localized as="dialog" copy={['aria-label']} ref={menu} id="site-more-menu" className={styles.menu} aria-modal="true" aria-label="More navigation" onKeyDown={keepMenuTabInside} onCancel={(event:React.SyntheticEvent<HTMLDialogElement>)=>{if(event.target!==event.currentTarget)return;event.preventDefault();event.stopPropagation();setMenuOpen(false);}} onClick={(event:React.MouseEvent<HTMLDialogElement>)=>{
   if(event.target!==event.currentTarget)return;
   const box=event.currentTarget.getBoundingClientRect();
   if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)setMenuOpen(false);
  }}><div className={styles.menuTitle}><strong><Text message="More"/></strong><Localized as="button" copy={['aria-label']} type="button" aria-label="Close menu" autoFocus onClick={()=>setMenuOpen(false)}><X aria-hidden="true"/></Localized></div>
    {moreWork.map(item=>link(item))}
    {moreWork.length?<div className={styles.group} aria-hidden="true"/>:null}
    {morePublic.map(item=>link(item))}
    {moreUtility.length?<div className={styles.group} aria-hidden="true"/>:null}
    {moreUtility.map(item=>link(item))}
    {user?link(aboutDestination):null}
    <GooglePlayLink current={androidTesting} onOpen={()=>setMenuOpen(false)}/>
    <div className={styles.legal}><NavigationLink href="/privacy" aria-current={pathname==='/privacy'?'page':undefined}><Text message="Privacy"/></NavigationLink><NavigationLink href="/terms" aria-current={pathname==='/terms'?'page':undefined}><Text message="Terms"/></NavigationLink></div></Localized>:null}
 </>;
}
