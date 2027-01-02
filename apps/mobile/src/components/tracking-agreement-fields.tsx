import { View } from 'react-native';
import { maximumHandlingNoteLength } from '../../../../src/lib/tracking-sessions/agreement-draft';
import { Switch } from './branded-switch';
import { Copy, Field } from './ui';

type Props = {
  include: boolean;
  changeInclude: (value: boolean) => void;
  windowValue: string;
  changeWindow: (value: string) => void;
  handlingNote: string;
  changeHandlingNote: (value: string) => void;
  disabled: boolean;
  alwaysOpen?: boolean;
  phone?: boolean;
};

export function TrackingAgreementFields(props: Props) {
  return <View style={{ gap: 12 }}>
    {!props.alwaysOpen && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1 }}><Copy message="Propose a GPS reporting window" /></View>
      <Switch accessibilityLabel="Propose a GPS reporting window" value={props.include}
        onValueChange={props.changeInclude} disabled={props.disabled} />
    </View>}
    {(props.alwaysOpen || props.include) && <>
      <Copy message={props.phone?'The assigned driver and shipment owner must agree. Missed reports are saved privately.':'GPS stays assigned until delivery ends. Both parties see gaps and alerts. If the shipment owner requests review, authorized staff can see the last approximate area.'} />
      <Field message={props.phone?'Minutes without a phone update':'Minutes without a GPS update'} value={props.windowValue} keyboardType="number-pad"
        maxLength={10} onChangeText={props.changeWindow} editable={!props.disabled} />
      <Field message="Handling or handover instructions (optional)" value={props.handlingNote} multiline
        maxLength={maximumHandlingNoteLength} onChangeText={props.changeHandlingNote} editable={!props.disabled} />
    </>}
  </View>;
}
