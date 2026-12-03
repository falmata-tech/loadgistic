'use client';
import React from 'react';
import {Text,useTranslation} from './localization';
export function ExampleCargoPhoto(){
 const {t}=useTranslation();
 const [open,setOpen]=React.useState(false),[requested,setRequested]=React.useState(false);
 return <section className="card stack"><strong><Text message="Current trip photo"/></strong>
  <button className="button secondary small" aria-expanded={open} onClick={()=>setOpen(!open)}><Text message={open?'Close photo':'View example photo'}/></button>
  {open&&<img src="/marketing/example-cargo-space.jpg" alt={t('Example cargo space')} width={800} height={533} style={{width:'100%',height:'auto',borderRadius:8}}/>}
  {requested?<small role="status"><Text message="Example request recorded. In your network, the transporter receives it."/></small>:<button className="button secondary small" onClick={()=>setRequested(true)}><Text message="Try requesting a new photo"/></button>}
 </section>;
}
