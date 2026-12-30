import {Text} from './localization';
import styles from './example-badge.module.css';

type Kind = 'profile' | 'vehicle' | 'shipment';

export function ExampleBadge({kind = 'profile'}: {kind?: Kind}) {
  return <span className={styles.badge} data-example={kind}>
    <Text message={kind === 'vehicle' ? 'Example vehicle' : kind === 'shipment' ? 'Example shipment' : 'Example profile'}/>
  </span>;
}
