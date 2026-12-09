import {workspaceFormReturnPath} from '@/lib/workspace-form-navigation.js';
import { NextRequest,NextResponse } from 'next/server.js';
import { getCurrentUser } from '@/lib/auth';
import { submitVerification } from '@/lib/verification.js';
import { redirectWith,text } from '@/lib/redirects';
import { errorMessage } from '@/lib/errors';

export const runtime='nodejs';

const staleSubjectErrors=new Set(['FORBIDDEN','SUBSCRIPTION_ACCESS_REQUIRED','VERIFICATION_SUBJECT_CHANGED','VERIFICATION_ALREADY_SUBMITTED']);
const rejectedDocumentErrors=new Set(['INVALID_VERIFICATION_TYPE','TRUCK_AUTHORIZATION_DETAILS_REQUIRED','BUSINESS_MANAGER_NAME_REQUIRED',
  'VERIFICATION_DOCUMENT_REQUIRED','FILE_TOO_LARGE','UNSUPPORTED_FILE_TYPE','FILE_CONTENT_MISMATCH']);

export async function POST(request:NextRequest) {
  const json=request.headers.get('accept')?.split(',').some(type=>type.trim()==='application/json');
  const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
  const user=await getCurrentUser();
  if(!user)return json?reply({error:'Sign in to continue.',staleSubject:true},401):NextResponse.redirect(new URL('/login',request.url),303);
  let returnTo='/app/verification';
  try {
    const form=await request.formData();
    returnTo=workspaceFormReturnPath(text(form,'returnTo'),returnTo);
    const expectedAccountId=text(form,'expectedAccountId');
    if((json||expectedAccountId)&&expectedAccountId!==user.id)throw new Error('FORBIDDEN');
    const file=form.get('file');
    await submitVerification(user,{subjectType:text(form,'subjectType'),subjectId:text(form,'subjectId'),verificationType:text(form,'verificationType'),relatedVehicleId:text(form,'relatedVehicleId'),expiresOn:text(form,'expiresOn'),documentName:text(form,'documentName')},file&&typeof file!=='string'?file:null);
    return json?reply({ok:true,returnTo}):redirectWith(request,returnTo,'success','Verification submitted for review.');
  } catch(error) {
    const message=errorMessage(error);
    if(!json)return redirectWith(request,returnTo,'error',message);
    const code=error instanceof Error?error.message:'';
    const staleSubject=staleSubjectErrors.has(code);
    return reply({error:message,staleSubject},staleSubject?(code==='FORBIDDEN'?403:409):rejectedDocumentErrors.has(code)?400:500);
  }
}
