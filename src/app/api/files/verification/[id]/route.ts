import { NextRequest,NextResponse } from 'next/server.js';
import { getCurrentUser } from '@/lib/auth';
import { getVerificationFile } from '@/lib/verification.js';
import { privateDocumentHeaders } from '@/lib/private-storage.js';
import { readAuthorizedPrivateFile } from '@/lib/authorized-private-file.js';

export const runtime='nodejs';

export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const user=await getCurrentUser();
  if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});
  const {id}=await params;
  const file=await readAuthorizedPrivateFile(()=>getVerificationFile(user,id));
  if(!file)return NextResponse.json({error:'Not found'},{status:404});
  return new NextResponse(file.bytes,{headers:privateDocumentHeaders(file.mimeType,file.originalName)});
}
