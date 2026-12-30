import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server.js';
import { getSupabasePublicConfig } from './config';
import {networkLoginHref,networkPartnersIntent} from '../network-return-intent.js';

export async function refreshSupabaseSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  // Most guest map reads and native bearer requests have no browser session
  // to renew. Route handlers still authenticate every protected operation.
  // The legacy Network entry must also redirect guests with their task intact.
  const networkEntry=request.nextUrl.pathname==='/app/network'&&['GET','HEAD'].includes(request.method);
  if(!networkEntry&&!request.cookies.getAll().some(cookie=>cookie.name.startsWith('sb-')))return response;
  const { url, publishableKey } = getSupabasePublicConfig();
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
  if(!data?.user&&networkEntry){
    const params=request.nextUrl.searchParams;
    const query=params.get('partnerQuery')??params.get('q');
    const action=params.get('partners')??(query||params.get('start')==='broker'?'find':'connections');
    const target=networkPartnersIntent('private',action,query,params.get('workspace'))||networkPartnersIntent('private','connections','');
    const entry=NextResponse.redirect(new URL(networkLoginHref(target),request.nextUrl.origin));
    entry.headers.set('Cache-Control','private, no-store');
    for(const cookie of response.cookies.getAll())entry.cookies.set(cookie);
    return entry;
  }
  return response;
}
