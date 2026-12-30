import {NextRequest,NextResponse} from 'next/server.js';
import {getCurrentUser} from '@/lib/auth';
import {updateOwnAccountDetails} from '@/lib/identity/account-details';
import {canEditAccountDetails} from '@/lib/account-details.js';
import {historicalPublicFirstName} from '@/lib/personal-identity.js';
import {errorMessage} from '@/lib/errors';
import {redirectWith} from '@/lib/redirects';

export async function GET(){
  const user=await getCurrentUser({allowLimited:true});
  const headers={'Cache-Control':'private, no-store'};
  if(!user||!canEditAccountDetails(user))return NextResponse.json({ok:false},{status:user?403:401,headers});
  return NextResponse.json({ok:true,details:{
    accountId:user.id,firstName:user.firstName||historicalPublicFirstName(user.name),lastName:user.lastName||'',
    phone:user.phone||'',publicCallbackPhone:user.publicCallbackPhone||''
  }},{headers});
}

export async function POST(request:NextRequest){
  const nativeForm=/^(application\/x-www-form-urlencoded|multipart\/form-data)(;|$)/i.test(request.headers.get('content-type')||'');
  function failure(message:string,status:number){
    return nativeForm?redirectWith(request,'/app/more','error',message):NextResponse.json({ok:false,error:message},{status});
  }
  const user=await getCurrentUser({allowLimited:true});
  if(!user)return failure('Please sign in again to save your account details.',401);
  let input:unknown;
  try{
    if(nativeForm){
      const form=await request.formData();
      const keys=[...form.keys()];
      if(new Set(keys).size!==keys.length)throw new Error('INVALID_ACCOUNT_DETAILS');
      const changed=form.get('publicCallbackChanged');
      if(changed!==null&&changed!=='0'&&changed!=='1')throw new Error('INVALID_ACCOUNT_DETAILS');
      input=Object.fromEntries(form.entries());
      delete (input as Record<string,unknown>).publicCallbackChanged;
      if(changed!=='1'&&typeof (input as Record<string,unknown>).publicCallbackPhone==='string'&&String((input as Record<string,unknown>).publicCallbackPhone).trim()===(user.publicCallbackPhone||'')){
        delete (input as Record<string,unknown>).publicCallbackPhone;
      }
    }else input=await request.json();
  }catch{
    return failure(errorMessage(new Error('INVALID_ACCOUNT_DETAILS')),400);
  }
  if(input&&typeof input==='object'&&'expectedAccountId' in input){
    const {expectedAccountId,...details}=input as Record<string,unknown>;
    if(expectedAccountId!==user.id)return failure('Your account changed. Open Account again before saving.',409);
    input=details;
  }
  try{
    await updateOwnAccountDetails(user,input);
    return nativeForm?redirectWith(request,'/app/more','success','Account details saved.'):NextResponse.json({ok:true});
  }catch(error){
    const code=error instanceof Error?error.message:'';
    return failure(errorMessage(error),code==='FORBIDDEN'?403:code==='INVALID_ACCOUNT_DETAILS'?400:500);
  }
}
