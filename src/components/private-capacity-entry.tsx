import Link from 'next/link';
import {Text} from './localization';
import type {ReactNode} from 'react';
import styles from './private-capacity-entry.module.css';

export function PrivateCapacityEntry({children}:{children:ReactNode}){
 return <div className={styles.workspace} data-testid="private-capacity-entry">
  <div className={styles.map}>{children}</div>
  <section className={styles.card} aria-label="Your Private Network">
   <p><Text message="Explore example trucks. Create your network to see the vehicles your partners share."/></p>
   <div className={styles.actions}>
    <Link className="button secondary small" href="/login?from=shared-capacity"><Text message="Sign in"/></Link>
    <Link className="button small" href="/signup?audience=BUSINESS"><Text message="Create a business account"/></Link>
   </div>
  </section>
 </div>;
}
