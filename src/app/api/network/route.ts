import {NextResponse} from 'next/server.js';

export function POST(){
  return NextResponse.json({error:'This endpoint is retired. Use Manage partners to manage your connections.'},{status:410});
}
