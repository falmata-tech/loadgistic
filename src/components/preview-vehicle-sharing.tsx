'use client';

import React, {type ReactNode} from 'react';
import {Building2,ChevronRight,Eye,EyeOff,LockKeyhole} from 'lucide-react';
import {previewPartnerAccess,previewPartners,previewPartnerStatus,type PreviewRole,type PreviewVehicle} from '@/lib/transporter-preview';
import {ExampleBadge} from './example-badge';
import {Text,useTranslation} from './localization';
import {TrackingDetailDialog} from './tracking-detail-dialog';
import directory from './business-directory.module.css';
import panel from './partner-preview.module.css';
import styles from './transporter-workspace-preview.module.css';

function SharingStatus({status}:{status:ReturnType<typeof previewPartnerStatus>}) {
  const Icon=status==='Not shared'?EyeOff:status==='Exclusive share'?LockKeyhole:Eye;
  return <span className={styles.inline} data-shared={status!=='Not shared'}>
    <Icon aria-hidden="true"/>
    <Text message={status}/>
  </span>;
}

// Illustrate the recipients of this vehicle's signals. Partner management
// belongs to the signed-in network and never receives a preview identifier.
export function PreviewVehicleSharing({vehicle}:{vehicle:PreviewVehicle}) {
  return <ul className={styles.partnerList}>
    {previewPartners.map((name,index)=><li key={name}>
      <strong>{name}</strong>
      <SharingStatus status={previewPartnerStatus(vehicle,index)}/>
    </li>)}
  </ul>;
}

export function TransporterPartnerPreview({role,picker,action}:{role:PreviewRole;picker:ReactNode;action:ReactNode}) {
  const {t}=useTranslation();
  const [selected,setSelected]=React.useState('');
  const partners=previewPartnerAccess(role);
  const current=partners.find(partner=>partner.name===selected);
  return <section className={panel.panel} aria-label={t('Manage partners')}>
    <div className={directory.connectionHeading}>
      <h2 className={styles.partnerTitle}><Text message="Connections"/></h2>
      {picker}
    </div>
    <div className={panel.records}>
      <ul className={directory.connectionsList+' '+styles.partnerRecords}>
        {partners.map(({name,vehicleCount})=><li key={name}>
          <button type="button" className={styles.record} aria-haspopup="dialog" onClick={()=>setSelected(name)}>
            <Building2 aria-hidden="true"/>
            <span className={styles.summary}>
              <strong>{name}<ExampleBadge/></strong>
              <small><Text message={vehicleCount===1?'{count} shared vehicle':'{count} shared vehicles'} values={{count:vehicleCount}}/></small>
            </span>
            <ChevronRight aria-hidden="true"/>
          </button>
        </li>)}
      </ul>
    </div>
    {current&&<TrackingDetailDialog title="Vehicle sharing" closeLabel="Close" onClose={()=>setSelected('')} className={styles.dialog}>
      <div className={styles.details}>
        <h3>{current.name}</h3>
        <ul className={styles.partnerList}>
          {current.vehicles.map(({vehicle,status})=><li key={vehicle.number}>
            <span className={styles.summary}><strong>{vehicle.model}</strong><small>{vehicle.number}</small></span>
            <SharingStatus status={status}/>
          </li>)}
        </ul>
        <div className={styles.actions}>{action}</div>
      </div>
    </TrackingDetailDialog>}
  </section>;
}
