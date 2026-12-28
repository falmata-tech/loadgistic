import {NextResponse} from 'next/server.js';
import {getCurrentUser} from '@/lib/auth';

// Legacy settings forms have no remaining writable sections.
export async function POST(){
  const user=await getCurrentUser();
  if(user?.role!=='ADMIN')return NextResponse.json({error:'Forbidden'},{status:403});
  return NextResponse.json({error:'This feature is no longer available.'},{status:410});
}
