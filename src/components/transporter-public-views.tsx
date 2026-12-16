'use client';

import Link from 'next/link';
import {Search,Truck} from 'lucide-react';
import {Text,useTranslation} from './localization';
import {marketingLanguagePath} from '@/lib/i18n/marketing-routing.js';
import styles from './transporter-workspace-preview.module.css';

export function TransporterPublicViews({directory=false}:{directory?:boolean}) {
  const {locale,t}=useTranslation();
  return <nav className={styles.publicViews} aria-label={t('For Transporters')}>
    <Link href={marketingLanguagePath('/for-transporters',locale)} aria-current={!directory?'page':undefined}>
      <Truck aria-hidden="true"/><Text message="Transporter workspace"/>
    </Link>
    <Link href={marketingLanguagePath('/for-transporters/logistics-providers',locale)} aria-current={directory?'page':undefined}>
      <Search aria-hidden="true"/><Text message="Find logistics providers"/>
    </Link>
  </nav>;
}
