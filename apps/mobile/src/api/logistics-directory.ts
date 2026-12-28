import {z} from 'zod';
import {logisticsConnection,logisticsHandle as handleSchema,logisticsPublicProfile,type LogisticsDirectoryPage,type LogisticsPublicProfile} from '../../../../src/lib/logistics-public-profile/contract.ts';

export type LogisticsProfile=LogisticsPublicProfile;
export type LogisticsConnection=z.infer<typeof logisticsConnection>;
export const logisticsDirectoryPath='/api/public/logistics-directory';
export const logisticsHandle=(value:unknown):value is string=>handleSchema.safeParse(value).success;

const directoryPage=z.object({items:z.array(logisticsPublicProfile).max(12),next:handleSchema.nullable()}).strict();
function directoryResult(value:unknown,signedIn:boolean):LogisticsDirectoryPage{
 const result=directoryPage.safeParse(value);
 if(!result.success||result.data.items.some((profile,index)=>
   !signedIn&&(!profile.example||!profile.city.trim())||
   profile.example&&profile.phone!==null||
   index>0&&profile.handle<=result.data.items[index-1].handle
  )||result.data.next&&result.data.next!==result.data.items.at(-1)?.handle)
  throw Error('Could not load logistics teams. Try again.');
 return result.data;
}

export function parseLogisticsDirectoryPage(value:unknown):LogisticsDirectoryPage{
 return directoryResult(value,false);
}

export function parseMemberLogisticsDirectoryPage(value:unknown):LogisticsDirectoryPage{
 return directoryResult(value,true);
}

export function parseLogisticsConnection(value:unknown):LogisticsConnection{
 const result=logisticsConnection.safeParse(value);
 if(!result.success||result.data.status&&result.data.canRequest)throw Error('Could not confirm this change. Refresh before retrying.');
 return result.data;
}
