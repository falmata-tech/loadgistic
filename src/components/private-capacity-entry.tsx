import Link from 'next/link';
import {Text} from './localization';
import type {ReactNode} from 'react';
import styles from './private-capacity-entry.module.css';

export function PrivateCapacityEntry({children}:{children:ReactNode}){
 return <div className={styles.workspace} data-testid="private-capacity-entry">
  <div className={styles.map}>{children}</div>
  <section className={styles.card} aria-label="Private Capacity Network">
   <p><Text message="See how your private network can work. Explore sample vehicle updates, then create an account to connect with transporters and plan freight with your partners."/></p>
   <div className={styles.actions}>
    <Link className="button secondary small" href="/login?from=shared-capacity"><Text message="Sign in"/></Link>
    <Link className="button small" href="/signup?audience=BUSINESS"><Text message="Build your network"/></Link>
   </div>
  </section>
 </div>;
}
