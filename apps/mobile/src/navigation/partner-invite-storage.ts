import {partnerInviteStorageKey,partnerInviteToken} from '../../../../src/lib/partner-invite.js';
import * as storage from '../session/storage';

export async function readPartnerInvite(){
 try{return partnerInviteToken(await storage.getItemAsync(partnerInviteStorageKey));}catch{return '';}
}
export async function savePartnerInvite(token:string){
 if(!partnerInviteToken(token))return;
 try{await storage.setItemAsync(partnerInviteStorageKey,token,{keychainAccessible:storage.WHEN_UNLOCKED_THIS_DEVICE_ONLY});}catch{/* The original link can still be opened again. */}
}
export async function clearPartnerInvite(){
 try{await storage.deleteItemAsync(partnerInviteStorageKey);}catch{/* An unavailable store cannot resume the invitation. */}
}
