'use client';

import Image from 'next/image';
import Link from 'next/link';
import {ArrowRight,Network,Truck} from 'lucide-react';
import {Text,useTranslation} from './localization';
import {platformAbout} from '@/lib/platform-copy.js';
import styles from './about-audiences.module.css';

export function AboutAudiences({signedIn}:{signedIn:boolean}){
  const {t}=useTranslation();
  return <div className={styles.about}>
    <header className={styles.introduction}>
      <div>
        <h1><Text message={platformAbout.title}/></h1>
        <p><Text message={platformAbout.body}/></p>
      </div>
      <Image className={styles.photo} src="/marketing/transport-partnerships-v2.webp"
        alt={t(platformAbout.visualAlt)} width={1200} height={800} sizes="(max-width: 680px) 100vw, 450px" priority/>
    </header>
    <div className={styles.audiences}>
      {platformAbout.sections.map(section=>{
        const Icon=section.id==='logistics'?Network:Truck;
        return <section className={styles.panel} key={section.id} aria-labelledby={`about-${section.id}`}>
          <h2 id={`about-${section.id}`}><Icon aria-hidden="true"/><Text message={section.label}/></h2>
          <p><Text message={section.summary}/></p>
          {!signedIn&&<Link className={styles.action} href={section.href}>
            <Text message={section.action}/><ArrowRight aria-hidden="true"/>
          </Link>}
        </section>;
      })}
    </div>
    <footer className={styles.legal}>
      <Link href="/privacy"><Text message="Privacy"/></Link>
      <Link href="/terms"><Text message="Terms"/></Link>
      <Link href="/delete-account"><Text message="Account and data deletion"/></Link>
    </footer>
  </div>;
}
