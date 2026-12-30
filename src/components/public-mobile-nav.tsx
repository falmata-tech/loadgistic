'use client';
import React from 'react';
import {NavigationLink as ClientNavigationLink} from './navigation-link';
import {usePathname} from 'next/navigation';
import {MoreHorizontal,X} from 'lucide-react';
import {marketingLanguagePath,marketingLocalePage} from '../lib/i18n/marketing-routing.js';
import {Localized,Text} from './localization';
import {activeSiteDestination,phonePrimaryDestinations,siteNavigationGroups,type SiteDestination,type SiteNavigationUser} from './site-navigation';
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
 const NavigationLink=documentNavigation?'a':ClientNavigationLink;
 const pathname=usePathname(),active=activeSiteDestination(pathname,user),[menuOpen,setMenuOpen]=React.useState(false),[ready,setReady]=React.useState(false);
 const {work,account,resources}=siteNavigationGroups(user);
 const primary=phonePrimaryDestinations(user);
 const primaryKeys=new Set(primary.map(item=>item.key));
 const secondary=(item:SiteDestination)=>!primaryKeys.has(item.key);
 const moreWork=work.filter(secondary),moreAccount=account.filter(secondary);
 const menu=React.useRef(null as HTMLDialogElement|null),menuTrigger=React.useRef(null as HTMLButtonElement|null),currentPath=React.useRef(pathname);
 currentPath.current=pathname;
 const moreActive=active==='install'||[...moreWork,...moreAccount,...resources].some(item=>item.key===active);
 const marketingLocale=!user?marketingLocalePage(pathname)?.locale:undefined;
 React.useEffect(()=>{setMenuOpen(false);},[pathname]);
 React.useEffect(()=>{setReady(true);},[]);
 React.useEffect(()=>{
  if(!menuOpen||!menu.current)return;
  const element=menu.current,openedPath=pathname,previousOverflow=document.body.style.overflow;
  element.showModal();document.body.style.overflow='hidden';
  const resized=()=>{if(!menuTrigger.current?.getClientRects().length)setMenuOpen(false);};
  window.addEventListener('resize',resized);
  return()=>{
   window.removeEventListener('resize',resized);
   if(element.open)element.close();
   document.body.style.overflow=previousOverflow;
   if(currentPath.current===openedPath&&menuTrigger.current?.isConnected)menuTrigger.current.focus({preventScroll:true});
  };
 },[menuOpen]);
 const link=(item:SiteDestination)=><NavigationLink key={item.key} href={marketingLocale?marketingLanguagePath(item.href,marketingLocale):item.href} className={active===item.key?'active':undefined} aria-current={active===item.key?'page':undefined} onClick={(event:React.MouseEvent<HTMLAnchorElement>)=>{
  if(item.key==='my-work'&&(pathname==='/app/home'||pathname==='/app/home/vehicles'&&!user?.drivesTruck)&&!event.defaultPrevented&&event.button===0&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&(!event.currentTarget.target||event.currentTarget.target==='_self'))event.preventDefault();
  setMenuOpen(false);
 }}><item.icon aria-hidden="true"/><span><Text message={item.label}/></span></NavigationLink>;
 const section=(name:'work'|'account'|'resources',items:SiteDestination[],inRail=false)=>{
  if(!items.length)return null;
  return <div data-nav-group={name} className={styles.section}>{items.map(item=>
   <div key={item.key} className={styles.row} data-primary={inRail&&primaryKeys.has(item.key)||undefined}>{link(item)}</div>
  )}</div>;
 };
 const downloads=(inMenu=false)=><div data-nav-group="downloads" className={`${styles.section} ${styles.downloads}`}>
  <AppInstallLink documentNavigation={documentNavigation} androidTesting={androidTesting} onOpen={()=>setMenuOpen(false)}/>
  <GooglePlayLink documentNavigation={documentNavigation} current={androidTesting} onOpen={inMenu?()=>setMenuOpen(false):undefined}/>
 </div>;
 const moreButton=(tablet=false)=><button type="button" className={`${tablet?styles.tabletMore:''} ${menuOpen||moreActive?'active':''}`}
  aria-current={moreActive?'page':undefined} aria-expanded={menuOpen} aria-controls="site-more-menu"
  aria-haspopup="dialog" disabled={!ready} onClick={event=>{menuTrigger.current=event.currentTarget;setMenuOpen(true);}}>
   <MoreHorizontal aria-hidden="true"/><span><Text message="More"/></span>
 </button>;
 return <>
  <Localized as="nav" copy={["aria-label"]} className={`public-workspace-nav ${styles.rail}`} aria-label="Site navigation">
   {section('work',work,true)}
   {section('account',account,true)}
   {section('resources',resources,true)}
   {downloads()}
   {moreButton(true)}
  </Localized>
  <Localized as="nav" copy={["aria-label"]} className="public-mobile-nav" aria-label="Mobile navigation">
   {primary.map(item=>link(item))}
   {moreButton()}
  </Localized>
  {menuOpen?<Localized as="dialog" copy={['aria-label']} ref={menu} id="site-more-menu" className={styles.menu} aria-modal="true" aria-label="More navigation" onKeyDown={keepMenuTabInside} onCancel={(event:React.SyntheticEvent<HTMLDialogElement>)=>{if(event.target!==event.currentTarget)return;event.preventDefault();event.stopPropagation();setMenuOpen(false);}} onClick={(event:React.MouseEvent<HTMLDialogElement>)=>{
   if(event.target!==event.currentTarget)return;
   const box=event.currentTarget.getBoundingClientRect();
   if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)setMenuOpen(false);
  }}><div className={styles.menuTitle}><strong><Text message="More"/></strong><Localized as="button" copy={['aria-label']} type="button" aria-label="Close menu" autoFocus onClick={()=>setMenuOpen(false)}><X aria-hidden="true"/></Localized></div>
    {section('work',moreWork)}
    {section('account',moreAccount)}
    {section('resources',resources)}
    {downloads(true)}
  </Localized>:null}
 </>;
}
