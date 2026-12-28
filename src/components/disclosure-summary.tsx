import type {ReactNode} from 'react';
import {ChevronDown} from 'lucide-react';

export function DisclosureSummary({children,className,leading,trailing}:{
 children:ReactNode;className?:string;leading?:ReactNode;trailing?:ReactNode;
}){
 return <summary className={['app-disclosure-summary',className].filter(Boolean).join(' ')}>
  {leading}
  <span className="app-disclosure-label">{children}</span>
  {trailing}
  <ChevronDown className="app-disclosure-chevron" size={16} aria-hidden="true"/>
 </summary>;
}
