import { createClient } from '@supabase/supabase-js';
import type { Page } from 'playwright-core';
import { auditIdentity, checked, localAuditService } from './audit-helpers';
export async function expoFixtureLogin(page: Page, email: string) {
    const service = localAuditService();
    const endpoint = new URL(service.supabaseUrl);
    if (endpoint.hostname !== '127.0.0.1' || endpoint.port !== '55321')
        throw Error('EXPO_LOCAL_FIXTURE_ONLY');
    const identity = await auditIdentity(service, email);
    const user = checked(await service.auth.admin.getUserById(identity.id)).user;
    if (!user.email_confirmed_at || !/@(loadgistic\.local|providers\.loadgistic\.test)$/.test(user.email || ''))
        throw Error('EXPO_SYNTHETIC_USER_REQUIRED');
    const client = createClient(endpoint.href, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
    const link = checked(await service.auth.admin.generateLink({ type: 'magiclink', email: user.email }));
    const login = checked(await client.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: 'magiclink' }));
    const entry = 'http://localhost:8084/local-fixture-entry';
    const bootstrap = (route: any) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Local browser fixture</title>' });
    await page.route(entry, bootstrap);
    try {
        await page.goto(entry);
        await page.evaluate(token => window.sessionStorage.setItem('loadgistic.account.refresh.v1', token), login.session.refresh_token);
    }
    finally {
        await page.unroute(entry, bootstrap);
    }
}
