export const supportTopics = [{ id: 'ACCOUNT', label: 'Account' }, { id: 'VERIFICATION', label: 'Documents' }, { id: 'LOAD_TRACKING', label: 'Shipment and tracking' }, { id: 'CAPACITY', label: 'Vehicle capacity' }, { id: 'GPS_SETUP', label: 'GPS device setup' }, { id: 'OTHER', label: 'Something else' }];
export const supportTopic = (value: string) => value==='PAYMENT'?'Something else':supportTopics.find(item => item.id === value)?.label || 'Support';
export function supportHistoryPage(value:unknown){
 return typeof value==='string'&&/^(?:[1-9]\d{0,3}|10000)$/.test(value)?value:undefined;
}
export type SupportSummary = { id: string; category: string; status: string; agent: string; preview: string; updatedAt: string; messageCount: number };
type SupportTrackingContext={reference:string;status:string;trackingCase?:string};
export type SupportList = { open: SupportSummary | null; history: SupportSummary[]; page: number; pageCount: number; trackingContext?:SupportTrackingContext|null };
export type SupportThread = SupportSummary & { before: string; hasOlder: boolean; nextBefore: string; trackingContext:SupportTrackingContext|null; closeResult:{endedAt:string;endedBy:'TEAM'|'MEMBER'|null;resolution:string}|null; messages: { id: string; sequence:number; mine: boolean; body: string; createdAt: string; attachment: { id: string; name: string } | null }[] };
