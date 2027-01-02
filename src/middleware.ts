import { NextRequest, NextResponse } from 'next/server.js';
import { mutationOriginAllowed } from '@/lib/origin.js';
import { retiredDemandResponse } from '@/lib/retired-demand';
import { LOCALE_COOKIE } from '@/lib/i18n/core.js';
import { MARKETING_LOCALE_HEADER,marketingLocalePage,shouldPersistMarketingLocale } from '@/lib/i18n/marketing-routing.js';

export async function middleware(request: NextRequest) {
  if (['POST','PUT','PATCH','DELETE'].includes(request.method) && /^\/api\/(shipments|network)(\/|$)/.test(request.nextUrl.pathname)) {
    return retiredDemandResponse();
  }
  if (['POST','PUT','PATCH','DELETE'].includes(request.method)) {
    if (!mutationOriginAllowed(request.headers, request.url)) {
      return NextResponse.json({ ok: false, error: { code: 'INVALID_ORIGIN', message: 'Cross-origin mutation blocked.' } }, { status: 403 });
    }
  }
  // Only the exact customer embed can be framed. Remove any user input
  // before sending the layout flag and a fresh CSP nonce to the renderer.
  request.headers.delete('x-loadgistic-frame-layout');
  if(request.nextUrl.pathname==='/embed/tracking'){
    const {trackingFramePolicy}=await import('@/lib/tracking-sessions/embed.js');
    const policy=trackingFramePolicy(process.env,btoa(crypto.randomUUID()));
    if(!policy||request.nextUrl.search||!['GET','HEAD'].includes(request.method)){
      return new NextResponse(null,{status:404,headers:{'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex'}});
    }
    request.headers.set('x-loadgistic-frame-layout','tracking');
    request.headers.set('Content-Security-Policy',policy);
    const response=NextResponse.next({request});
    response.headers.set('Content-Security-Policy',policy);
    response.headers.set('Cache-Control','private, no-store');
    response.headers.set('CDN-Cache-Control','no-store');
    response.headers.set('Netlify-CDN-Cache-Control','no-store');
    response.headers.set('Referrer-Policy','no-referrer');
    response.headers.set('X-Robots-Tag','noindex, nofollow, nosnippet, noimageindex');
    response.headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=()');
    return response;
  }
  // Logout clears only this project's Auth cookies and attempts bounded managed
  // revocation itself. Do not make leaving a session depend on Auth refresh.
  if(request.method==='POST'&&request.nextUrl.pathname==='/api/auth/logout')return NextResponse.next({request});
  // Android verifies a static public certificate statement without account
  // cookies. Its availability must not depend on managed Auth being healthy.
  if(['GET','HEAD'].includes(request.method)&&request.nextUrl.pathname==='/.well-known/assetlinks.json')
    return NextResponse.next({request});
  // Derive translated marketing metadata from the public pathname. An incoming
  // header cannot relabel the English canonical or any private workspace.
  request.headers.delete(MARKETING_LOCALE_HEADER);
  const marketing=marketingLocalePage(request.nextUrl.pathname);
  if(marketing){
    request.headers.set(MARKETING_LOCALE_HEADER,marketing.locale);
    request.cookies.set(LOCALE_COOKIE,marketing.locale);
  }
  const { refreshSupabaseSession } = await import('@/lib/supabase/session-middleware');
  const response=await refreshSupabaseSession(request);
  if(marketing&&shouldPersistMarketingLocale(request)){
    response.cookies.set(LOCALE_COOKIE,marketing.locale,{path:'/',maxAge:31536000,sameSite:'lax',secure:request.nextUrl.protocol==='https:'});
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)']
};
