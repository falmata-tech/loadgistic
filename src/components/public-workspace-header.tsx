import type {ReactNode} from 'react';
import {publicWorkspaceIntro} from '@/lib/platform-copy.js';
import {Text} from './localization';
import styles from './public-workspace-header.module.css';

/** The same introduction and task switcher stay available on each preview. */
export function PublicWorkspaceHeader({children}: {children: ReactNode}) {
  return <header className={styles.header} data-public-workspace="" data-navigation-tabs="">
    <div className={styles.intro}>
      <h1>
        <span className={styles.full}><Text message={publicWorkspaceIntro.title}/></span>
        <span className={styles.compact} data-workspace-summary=""><Text message={publicWorkspaceIntro.mobile}/></span>
      </h1>
      <div className={styles.description}>
        <p className={styles.full}><Text message={publicWorkspaceIntro.description}/></p>
        <span className={styles.compact} data-workspace-guidance=""><Text message={publicWorkspaceIntro.mobileDescription}/></span>
      </div>
    </div>
    {children}
  </header>;
}
