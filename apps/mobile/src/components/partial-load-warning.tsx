import {View} from 'react-native';
import {Copy} from './ui';
import {useLanguage} from '../localization/provider';
import {partialLoadOwnerMessage,partialLoadTrustMessage} from '../../../../src/lib/partial-load-owners.js';

export function PartialLoadWarning({value,example=false}:{value?:string|null;example?:boolean}){
 const {t}=useLanguage();
 const message=partialLoadOwnerMessage(value,example);
 return message?<View accessibilityLiveRegion="polite"><Copy>{t(message)}</Copy><Copy>{t(partialLoadTrustMessage)}</Copy></View>:null;
}
