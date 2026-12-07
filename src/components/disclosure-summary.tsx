import type {ReactNode} from 'react';
import {ChevronDown} from 'lucide-react';

export function DisclosureSummary({children,className}:{children:ReactNode;className?:string}){
 return <summary className={['app-disclosure-summary',className].filter(Boolean).join(' ')}>
  <span className="app-disclosure-label">{children}</span>
  <ChevronDown className="app-disclosure-chevron" size={16} aria-hidden="true"/>
 </summary>;
}
