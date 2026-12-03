import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server.js';
import { getSupabasePublicConfig } from './config';
import {networkPartnersIntent} from '../network-return-intent.js';

export async function refreshSupabaseSession(request: NextRequest) {
  const { url, publishableKey } = getSupabasePublicConfig();
  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, publishableKey, {
    auth: {
      flowType: 'pkce'
    },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      }
    }
  });

  // Do not trust getSession() as authorization evidence. getUser() validates
  // the token with Supabase Auth and refreshes cookie state when needed.
  const {data}=await supabase.auth.getUser();
  if(!data?.user&&['GET','HEAD'].includes(request.method)&&request.nextUrl.pathname==='/app/network'){
    // Preserve the legacy network task before its authenticated parent layout redirects.
    const query=request.nextUrl.searchParams.get('q');
    const action=query||request.nextUrl.searchParams.get('start')==='broker'?'find':'connections';
    const target=networkPartnersIntent('private',action,query)||networkPartnersIntent('private','connections','');
    const entry=NextResponse.rewrite(new URL(target,request.nextUrl.origin),{request});
    entry.headers.set('Cache-Control','private, no-store');
    for(const cookie of response.cookies.getAll())entry.cookies.set(cookie);
    return entry;
  }
  return response;
}
