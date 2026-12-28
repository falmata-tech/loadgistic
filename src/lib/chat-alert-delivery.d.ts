import type {ChatAlertSnapshot,ChatAlertEvent} from './chat-alert-contract';
export function createChatAlertTracker():{reset():void;next(snapshot:ChatAlertSnapshot):ChatAlertEvent[]};
export function chatAlertCopy(change:ChatAlertEvent):string;
export function chatAlertPresenceSequence(change:ChatAlertEvent):number|null;
export function createContinuityAlertTracker(client:'web'|'expo-web'):{
 reset():void;
 next(feed:ChatAlertSnapshot['continuity'],delivery:import('./browser-alert-delivery.js').BrowserAlertDelivery|null,body:string):void;
};
