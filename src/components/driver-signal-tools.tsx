'use client';

import Link from 'next/link';
import {CalendarDays, Camera, Gauge, MapPinned, Power, PowerOff, Repeat2, Shield} from 'lucide-react';
import React from 'react';
import {useTranslation} from './localization';
import styles from './driver-signal-tools.module.css';

const tools = {
  CAPACITY: [Gauge, 'Capacity'],
  PLANNED: [CalendarDays, 'Plan'],
  LOCATION: [MapPinned, 'Location'],
  RECURRING: [Repeat2, 'Preferred'],
  PHOTO: [Camera, 'Photo'],
  SHARING: [Shield, 'Sharing'],
  ON: [Power, 'Duty status'],
  OFF: [PowerOff, 'Duty status'],
} as const;

type Action = {
  key: keyof typeof tools;
  label: string;
  attention?: string;
} & ({open: () => void; disabled?: boolean; href?: never} | {href: string});

type Props = {
  actions: (Action | false | {key:'PHOTO'; render:(disabled:boolean)=>React.ReactNode})[];
  label?: string;
  disabled?: boolean;
  floating?: boolean;
};

export function DriverSignalTools({actions, label='Capacity signals', disabled, floating=true}: Props) {
  const {t} = useTranslation();
  const host = React.useRef(null as HTMLDivElement|null);
  const [captions, setCaptions] = React.useState('icons');
  const visible = actions.filter(action => action !== false);
  const toolKeys = visible.map(action => action.key).join(',');

  // Measure the actual translated captions and text scale, including after
  // fonts load. Hidden captions still have intrinsic widths, so no oscillation.
  React.useEffect(() => {
    const root: HTMLDivElement | null = host.current;
    if (!root) return;
    const labels = Array.from(root.querySelectorAll<HTMLElement>('[data-caption]'));
    const observer = new ResizeObserver(() => {
      const labelSpace = labels.reduce((total, item) => total + Math.max(44, item.offsetWidth + 10), 0);
      const horizontalSpace = labels.reduce((total, item) => total + item.offsetWidth + 46, 0);
      const available = root.clientWidth - 24; // Padding, border, group divider and rounding
      setCaptions(horizontalSpace <= available ? 'inline' : labelSpace <= available ? 'stacked' : 'icons');
    });
    observer.observe(root);
    labels.forEach(item => observer.observe(item));
    return () => observer.disconnect();
  }, [toolKeys]);

  return (
    <div ref={host} className={styles.host} data-floating={floating}>
      <nav className={styles.bar} data-driver-tools="" data-captions={captions} aria-label={t(label)}
        tabIndex={disabled ? 0 : undefined}>
        {visible.map(action => {
          if ('render' in action) return action.render(Boolean(disabled));
          const [Icon, caption] = tools[action.key];
          const name = t(action.label);
          const help = action.attention ? t(action.attention) : undefined;
          const props = {'aria-label': name, 'aria-description': help, title: help || name, 'data-tool': action.key,
            'data-attention': help ? '' : undefined};
          const content = <><Icon aria-hidden="true"/><span data-caption="" aria-hidden="true">{t(caption)}</span></>;
          return action.href !== undefined
            ? <Link key={action.key} {...props} href={action.href}>{content}</Link>
            : <button key={action.key} {...props} type="button" aria-haspopup="dialog"
                disabled={Boolean(disabled || action.disabled)} onClick={action.open}>{content}</button>;
        })}
      </nav>
    </div>
  );
}
