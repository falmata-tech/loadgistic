'use client';

import React from 'react';
import {Text} from './localization';

export function InviteTransporter(){
 const [copied,setCopied]=React.useState(false),[link,setLink]=React.useState('');
 async function invite(){
  const url=new URL('/signup?audience=PROVIDER',window.location.origin).href;
  try{await navigator.clipboard.writeText(url);setLink('');setCopied(true);}
  catch{setCopied(false);setLink(url);}
 }
 return <div>
  <button className="button secondary small" type="button" onClick={()=>void invite()}><Text message="Copy transporter signup link"/></button>
  {copied?<span role="status"><Text message="Invitation link copied"/></span>:null}
  {link?<label><Text message="Transporter signup link"/><input readOnly value={link} onFocus={event=>event.target.select()}/></label>:null}
 </div>;
}
