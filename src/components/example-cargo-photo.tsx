'use client';
import React from 'react';
import {Text,useTranslation} from './localization';

export function ExampleCargoPhoto(){
 const {t}=useTranslation();
 const [open,setOpen]=React.useState(false);
 return <section className="card stack"><strong><Text message="Current trip photo"/></strong>
  <button type="button" className="button secondary small" aria-expanded={open} onClick={()=>setOpen(!open)}><Text message={open?'Close photo':'View photo'}/></button>
  {open&&<img src="/marketing/example-cargo-space.jpg" alt={t('Cargo space')} width={800} height={533} style={{width:'100%',height:'auto',borderRadius:8}}/>}
  <a className="button secondary small" href="/signup?audience=BUSINESS"><Text message="Request a new photo"/></a>
 </section>;
}
