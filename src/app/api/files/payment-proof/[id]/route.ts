import { NextRequest,NextResponse } from 'next/server.js';
import { getCurrentUser } from '@/lib/auth';
import { getPaymentProofFile } from '@/lib/billing.js';
import { privateDocumentHeaders } from '@/lib/private-storage.js';
import { readAuthorizedPrivateFile } from '@/lib/authorized-private-file.js';

export const runtime='nodejs';

export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const user=await getCurrentUser({allowLimited:true});
  if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});
  const {id}=await params;
  const proof=await readAuthorizedPrivateFile(()=>getPaymentProofFile(user,id));
  if(!proof)return NextResponse.json({error:'Not found'},{status:404});
  return new NextResponse(proof.bytes,{headers:privateDocumentHeaders(proof.mimeType,proof.originalName||'payment-proof')});
}
