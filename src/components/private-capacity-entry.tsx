import Link from 'next/link';
import {Localized,Text} from './localization';
import type {ReactNode} from 'react';
import styles from './private-capacity-entry.module.css';

export function PrivateCapacityEntry({children,returnHref}:{children:ReactNode;returnHref?:string}){
 return <div className={styles.workspace} data-testid="private-capacity-entry">
  <Localized as="section" copy={['aria-label']} className={styles.map} aria-label="Example Network">{children}</Localized>
  <div className={styles.card}>
   {returnHref?<Link className="button small" href={returnHref}><Text message="Back to your workspace"/></Link>:<Link className="button small" href="/signup?audience=BUSINESS"><Text message="Build your own network"/></Link>}
  </div>
 </div>;
}
