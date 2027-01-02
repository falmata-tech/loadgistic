import {z} from 'zod';

const consent=z.object({
  available:z.boolean(),
  enabled:z.boolean(),
  revision:z.string().uuid().nullable(),
}).strict().refine(row=>row.revision!==null||(!row.available&&!row.enabled));

export function readPhoneConsent(value:unknown){
  const result=consent.safeParse(value);
  return result.success?result.data:null;
}

export function phoneConsentChange(value:unknown,enable:boolean){
  const saved=readPhoneConsent(value);
  if(!saved?.revision||enable===saved.enabled||enable&&!saved.available)return null;
  return {enabled:enable,revision:saved.revision};
}
