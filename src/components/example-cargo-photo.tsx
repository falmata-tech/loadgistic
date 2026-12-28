'use client';
import React from 'react';
import {Camera} from 'lucide-react';
import {Text,useTranslation} from './localization';

export function ExampleCargoPhoto({signInHref}:{signInHref?:string}){
 const {t}=useTranslation();
 const [open,setOpen]=React.useState(false);
 return <section className="cargo-photo-panel cargo-photo-inline" aria-label={t('Current trip photo')}>
  <h4><Camera aria-hidden="true"/><Text message="Current trip photo"/></h4>
  <div className="cargo-photo-panel-body">
   <div className="cargo-photo-actions">
    <button type="button" className="button secondary small" aria-expanded={open} onClick={()=>setOpen(!open)}><Text message={open?'Close photo':'View photo'}/></button>
    {signInHref&&<a className="button secondary small" href={signInHref}><Text message="Request a new photo"/></a>}
   </div>
   {open&&<img src="/marketing/example-cargo-space.jpg" alt={t('Cargo space')} width={800} height={533} style={{width:'100%',height:'auto',borderRadius:8}}/>}
  </div>
 </section>;
}
