'use client';

import React from 'react';
import {ChevronRight} from 'lucide-react';
import {vehicleConfigurationImage} from '@/lib/vehicle-configurations';
import {ExampleBadge} from './example-badge';
import {useTranslation} from './localization';
import card from './dispatch-vehicle-card.module.css';

type MapVehicleSummaryProps={
  model:string;
  configuration?:string|null;
  example:boolean;
  summary:React.ReactNode;
  children?:React.ReactNode;
  testId?:string;
  onOpen:()=>void;
};

// Shared presentation only. Each workspace supplies the facts its viewer can see.
export function MapVehicleSummary({model,configuration,example,summary,children,testId,onOpen}:MapVehicleSummaryProps){
  const {t}=useTranslation();
  const summaryId=React.useId();
  return <button className={card.identity} data-testid={testId} type="button"
    aria-haspopup="dialog" aria-label={t('Vehicle details')} aria-describedby={summaryId} onClick={onOpen}>
    <img className={card.thumbnail} src={vehicleConfigurationImage(configuration)} alt=""/>
    <span className={card.summary} id={summaryId}>
      <span className={card.title}><strong>{model}</strong>{example&&<ExampleBadge kind="vehicle"/>}</span>
      <span>{summary}</span>
      {children}
    </span>
    <ChevronRight size={18} aria-hidden="true"/>
  </button>;
}
