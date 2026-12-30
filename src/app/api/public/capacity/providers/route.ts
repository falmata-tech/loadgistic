import {NextResponse} from 'next/server.js';
import {checkRateLimit, requestKey} from '@/lib/rate-limit.js';
import {readDemoDispatchProviders} from '@/lib/server/demo-dispatch-providers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = {
  'Cache-Control':'private, no-store, max-age=0',
  'CDN-Cache-Control':'no-store',
  'Netlify-CDN-Cache-Control':'no-store'
};

export async function GET(request: Request) {
  if (new URL(request.url).search) {
    return NextResponse.json({error: 'Check your search.'}, {status: 400, headers});
  }
  try {
    const rate = await checkRateLimit(requestKey(request, 'guest-dispatch-providers'), 30, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({error: 'Please wait a moment.'}, {
        status: 429, headers: {...headers, 'Retry-After': String(rate.retryAfterSeconds)}
      });
    }
    return NextResponse.json({items: await readDemoDispatchProviders()}, {headers});
  } catch {
    return NextResponse.json({error: 'Could not load transporters.'}, {status: 503, headers});
  }
}
