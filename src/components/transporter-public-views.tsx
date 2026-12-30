'use client';

import {NavigationLink} from './navigation-link';
import {PublicWorkspaceHeader} from './public-workspace-header';
import {Network,Search,Truck} from 'lucide-react';
import {Text,useTranslation} from './localization';
import {marketingLanguagePath} from '@/lib/i18n/marketing-routing.js';
import type {PreviewRole} from '@/lib/transporter-preview';

type PreviewHeaderProps = {view:'fleet'|'partners'|'directory';role?:PreviewRole};

export function TransporterPreviewHeader({view,role='fleet'}:PreviewHeaderProps) {
  const {locale,t}=useTranslation();
  const home=marketingLanguagePath('/for-transporters',locale);
  const query=role==='fleet'?'':'?role='+role;
  const tasks=[
    {id:'fleet',label:'Manage Fleet',short:'Fleet',Icon:Truck,href:home+query},
    {id:'partners',label:'Manage partners',short:'Partners',Icon:Network,href:home+'?view=partners&role='+role},
    {id:'directory',label:'Discover logistics providers',short:'Discover',Icon:Search,
      href:marketingLanguagePath('/for-transporters/logistics-providers',locale)+query},
  ];
  return <PublicWorkspaceHeader>
    <nav aria-label={t('Transporters')}>
      {tasks.map(({id,label,short,Icon,href})=>
        <NavigationLink key={id} prefetch={false} href={href} aria-current={view===id?'page':undefined}>
          <Icon aria-hidden="true"/>
          <span data-task-name=""><Text message={label}/></span>
          <span data-task-short="" aria-hidden="true"><Text message={short}/></span>
        </NavigationLink>
      )}
    </nav>
  </PublicWorkspaceHeader>;
}
