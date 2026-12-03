import { NextRequest, NextResponse } from 'next/server.js';
import { mutationOriginAllowed } from '@/lib/origin.js';
import { retiredDemandResponse } from '@/lib/retired-demand';

export async function middleware(request: NextRequest) {
  if (['POST','PUT','PATCH','DELETE'].includes(request.method) && /^\/api\/(shipments|network)(\/|$)/.test(request.nextUrl.pathname)) {
    return retiredDemandResponse();
  }
  if (['POST','PUT','PATCH','DELETE'].includes(request.method)) {
    if (!mutationOriginAllowed(request.headers, request.url)) {
      return NextResponse.json({ ok: false, error: { code: 'INVALID_ORIGIN', message: 'Cross-origin mutation blocked.' } }, { status: 403 });
    }
  }
  // Logout clears only this project's Auth cookies and attempts bounded managed
  // revocation itself. Do not make leaving a session depend on Auth refresh.
  if(request.method==='POST'&&request.nextUrl.pathname==='/api/auth/logout')return NextResponse.next({request});
  // Android verifies a static public certificate statement without account
  // cookies. Its availability must not depend on managed Auth being healthy.
  if(['GET','HEAD'].includes(request.method)&&request.nextUrl.pathname==='/.well-known/assetlinks.json')
    return NextResponse.next({request});
  const { refreshSupabaseSession } = await import('@/lib/supabase/session-middleware');
  return refreshSupabaseSession(request);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)']
};
