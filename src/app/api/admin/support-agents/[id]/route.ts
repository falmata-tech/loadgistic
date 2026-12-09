import { NextRequest, NextResponse } from 'next/server.js';
import { getCurrentUser } from '@/lib/auth';
import { updateSupportAgent } from '@/lib/support.js';
import {retiredBrokerageResponse} from '@/lib/retired-brokerage';
import { errorMessage } from '@/lib/errors';
import { checked, redirectWith, text } from '@/lib/redirects';
import {teamMembersPath} from '@/lib/team-navigation.js';

export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const user=await getCurrentUser({allowLimited:true});
  if(!user)return NextResponse.redirect(new URL('/login',request.url),303);
  const {id}=await params;
  const form=await request.formData();
  const path=teamMembersPath(text(form,'agentPage'));
  try {
    if(checked(form,'canManageBrokerage'))return retiredBrokerageResponse();
    await updateSupportAgent(user,id,{
      active:checked(form,'active'),
      available:checked(form,'available'),
      canManageCustomers:checked(form,'canManageCustomers'),
      canManageOperations:checked(form,'canManageOperations'),
      canManageTrust:checked(form,'canManageTrust'),
      canManageBilling:checked(form,'canManageBilling'),
      canManageSupport:checked(form,'canManageSupport'),
      canManageBrokerage:false,
      canManageFeatured:checked(form,'canManageFeatured')
    });
    return redirectWith(request,path,'success','Support agent updated.');
  } catch(error) {
    return redirectWith(request,path,'error',errorMessage(error));
  }
}
