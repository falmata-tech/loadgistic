import { test, expect } from './browser-test';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { expoFixtureLogin } from './expo-fixture-login';
import { localAuditService, checked } from './audit-helpers';
import { registeredTrackingOwner } from './tracking-session-fixtures';
import { localDatabase } from './tracking-local-database';
async function fixture(page: any, initial = true) {
    const db = localAuditService(), suffix = randomUUID().slice(0, 8), handle = 'expo-second-' + suffix;
    const actor = await registeredTrackingOwner(db, handle + '@loadgistic.local');
    if (!actor.created)
        throw Error('NEW_SYNTHETIC_ACTOR_REQUIRED');
    const workspace = initial ? checked(await db.rpc('business_workspace_create', { actor_user_id: actor.id, command: { kind: 'BROKER', name: 'Expo second ' + suffix, handle } })) : null;
    checked(await db.from('profiles').update({first_name:'Expo',last_name:'Owner',full_name:'Expo Owner'}).eq('id',actor.id));
    await expoFixtureLogin(page, actor.email);
    async function cleanup() {
        await page.goto('about:blank', { waitUntil: 'commit' }).catch(() => { });
        checked(await db.from('support_conversations').delete().eq('customer_user_id', actor.id));
        const context = checked(await db.rpc('business_workspace_context', { actor_user_id: actor.id }));
        const workspaces = context.workspaces.filter((row: any) => row.membershipRole === 'OWNER');
        for (const row of workspaces) {
            const w = row;
            if (w.handle !== handle)
                throw Error('EXACT_SYNTHETIC_WORKSPACE_REQUIRED');
            const docs = checked(await db.from('verification_requests').select('id,storage_path').eq('submitted_by', actor.id).eq('subject_id', w.id));
            for (const doc of docs) {
                if (!doc.storage_path?.startsWith('supabase://verification/verification/'))
                    throw Error('EXACT_STORAGE_SCOPE_REQUIRED');
                checked(await db.storage.from('verification').remove([doc.storage_path.slice('supabase://verification/'.length)]));
            }
            const sql = `begin;set local lock_timeout='5s';set local statement_timeout='20s';
   do $scope$ begin
    if not exists(select 1 from auth.users where id='${actor.id}' and email='${handle}@loadgistic.local')
     or not exists(select 1 from public.business_workspaces where id='${w.id}' and handle='${handle}')
     or exists(select 1 from public.business_workspace_members where workspace_id='${w.id}' and user_id<>'${actor.id}')
     or exists(select 1 from public.account_connections where requester_id='${w.id}' or recipient_id='${w.id}')
    then raise exception 'EXACT_EXPO_SECOND_FIXTURE_REQUIRED';end if;
    delete from public.audit_logs where actor_user_id='${actor.id}';
    delete from public.verification_requests where submitted_by='${actor.id}' and subject_id='${w.id}';
    delete from public.business_workspace_selections where workspace_id='${w.id}';
    delete from public.business_workspace_audit where workspace_id='${w.id}';
    delete from public.business_workspace_invitations where workspace_id='${w.id}';
    delete from public.business_workspace_members where workspace_id='${w.id}' and user_id='${actor.id}';
    delete from public.business_workspaces where id='${w.id}' and handle='${handle}';
   end $scope$;commit;`;
            execFileSync('docker', ['exec', localDatabase(), 'psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres', '-c', sql], { timeout: 25000, stdio: 'pipe' });
        }
        checked(await db.from('support_conversations').delete().eq('customer_user_id', actor.id));
        checked(await db.from('audit_logs').delete().eq('actor_user_id', actor.id));
        checked(await db.auth.admin.deleteUser(actor.id));
    }
    return { db, actor, workspace, handle, cleanup };
}
async function sameOriginFetch(route: any) {
    const request = route.request(), url = new URL(request.url()), headers = await request.allHeaders();
    if (url.origin !== 'http://localhost:8084' || headers.origin !== url.origin)
        throw Error('EXACT_EXPO_SAME_ORIGIN_REQUIRED');
    return route.fetch({ headers: { ...headers, 'sec-fetch-site': 'same-origin' } });
}
async function chooseFile(page: any, bytes: Buffer) { const chooser = page.waitForEvent('filechooser'); await page.getByRole('button', { name: 'Choose file', exact: true }).click(); await (await chooser).setFiles({ name: 'current-evidence.png', mimeType: 'image/png', buffer: bytes }); await expect(page.getByText('current-evidence.png', { exact: true })).toBeVisible(); }
test.use({ baseURL: 'http://localhost:8084', trace: 'off', screenshot: 'off', video: 'off' });
test.beforeEach(async ({ page }) => { test.setTimeout(90000); await page.setViewportSize({ width: 320, height: 720 }); });
test('mobile business documents isolate type and reconcile a lost committed response', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile-chromium', 'The native recovery journey is exercised once on the phone project.');
    const owned = await fixture(page), endpoint = '/api/business-workspaces/' + owned.workspace.id + '/documents';
    let posts = 0;
    try {
        await page.goto('/business-account?'+new URLSearchParams({workspace:owned.workspace.id,view:'documents'}));
        await expect(page.getByRole('button', { name: 'Back to account', exact: true })).toBeVisible();
        await page.getByRole('button', { name: 'Submit document', exact: true }).click();
        await page.getByRole('radio', { name: 'Business owner National ID', exact: true }).click();
        await page.getByRole('textbox', { name: 'Document name', exact: true }).fill('Old identity draft');
        const bytes = await sharp({ create: { width: 128, height: 96, channels: 3, background: '#155eef' } }).png().toBuffer();
        await chooseFile(page, bytes);
        await page.getByRole('radio', { name: 'Business location proof', exact: true }).click();
        await expect(page.getByRole('textbox', { name: 'Document name', exact: true })).toHaveValue('');
        await expect(page.getByText('current-evidence.png', { exact: true })).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Send for review', exact: true })).toBeDisabled();
        await page.getByRole('textbox', { name: 'Document name', exact: true }).fill('Second-pass address');
        await chooseFile(page, bytes);
        const lost = async (route: any) => { if (route.request().method() !== 'POST') {
            await route.continue();
            return;
        } posts++; const saved = await sameOriginFetch(route); expect(saved.status(), JSON.stringify(await saved.json())).toBe(200); await route.abort(); };
        await page.route(url => url.pathname === endpoint, lost);
        await page.getByRole('button', { name: 'Send for review', exact: true }).click();
        await expect(page.getByRole('dialog').getByRole('button', { name: 'Refresh documents', exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Send for review', exact: true })).toHaveCount(0);
        await expect(page.getByRole('dialog').getByText(owned.workspace.name+' · @'+owned.handle, { exact: true })).toBeVisible();
        await page.screenshot({ path: info.outputPath('native-documents-unknown-320.png') });
        await page.unroute(url => url.pathname === endpoint, lost);
        await page.getByRole('dialog').getByRole('button', { name: 'Refresh documents', exact: true }).click();
        await page.getByRole('button', { name: 'Submitted documents', exact: true }).click();
        await expect(page.getByText('Second-pass address', { exact: true })).toBeVisible();
        const saved = checked(await owned.db.from('verification_requests').select('id,verification_type,status,document_name').eq('submitted_by', owned.actor.id).eq('subject_id', owned.workspace.id));
        expect(saved).toHaveLength(1);
        expect(saved[0]).toMatchObject({ verification_type: 'BUSINESS_ADDRESS', status: 'PENDING', document_name: 'Second-pass address' });
        expect(posts).toBe(1);
        await expect.poll(async()=>((await page.getByRole('dialog').getByRole('button',{name:'Documents',exact:true}).boundingBox())?.y??999)).toBeLessThanOrEqual(10);
        await page.screenshot({ path: info.outputPath('native-documents-readback-320.png') });
        writeFileSync(info.outputPath('documents.json'), JSON.stringify({ posts, saved, categoryCleared: true }, null, 2));
        const privateRead=page.waitForResponse(response=>new URL(response.url()).pathname===`/api/mobile/verification/${saved[0].id}`&&response.request().method()==='GET');
        await page.getByRole('button',{name:'Open private document',exact:true}).click();expect((await privateRead).status()).toBe(200);
        const document=page.getByRole('img',{name:'Submitted document',exact:true});await expect(document).toBeVisible();
        await expect.poll(()=>document.evaluate(element=>{const image=element instanceof HTMLImageElement?element:element.querySelector('img');return Boolean(image?.complete&&image.naturalWidth>0);})).toBe(true);
        await page.getByRole('button',{name:'Close document',exact:true}).click();await expect(document).toHaveCount(0);await expect(page.getByRole('heading',{name:'Submitted documents',exact:true})).toBeVisible();
        await page.getByRole('button', { name: 'Documents', exact: true }).click();
        await page.getByRole('button', { name: 'Back to account', exact: true }).click();
        await expect(page).toHaveURL(url=>!url.searchParams.has('view'));
        await page.reload();
        await expect(page.getByRole('button', { name: 'Documents', exact: true })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Request history', exact: true })).toHaveCount(0);
    }
    finally {
        await owned.cleanup();
    }
});
test('mobile workspace conflict shows authoritative fields and requires reopening', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile-chromium', 'The native recovery journey is exercised once on the phone project.');
    const owned = await fixture(page), endpoint = '/api/business-workspaces/' + owned.workspace.id;
    let posts = 0;
    try {
        await page.goto('/business-account');
        await page.getByRole('button', { name: 'Workspace details', exact: true }).click();
        await page.getByRole('button', { name: 'Edit workspace details', exact: true }).click();
        await page.getByRole('textbox', { name: 'Business name', exact: true }).fill('Stale draft');
        const directory = checked(await owned.db.rpc('business_workspace_directory', { actor_user_id: owned.actor.id, target_workspace_id: owned.workspace.id }));
        checked(await owned.db.rpc('business_workspace_command', { actor_user_id: owned.actor.id, target_workspace_id: owned.workspace.id, command: { action: 'UPDATE_DETAILS', expectedVersion: directory.workspace.version, name: 'Authoritative current name', cityPlaceRef: 'builtin:adama' } }));
        page.on('request', request => { if (new URL(request.url()).pathname === endpoint && request.method() === 'POST')
            posts++; });
        await page.getByRole('button', { name: 'Save changes', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Refresh', exact: true }).filter({ visible: true })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Back to account', exact: true })).toBeDisabled();
        await page.getByRole('button', { name: 'Refresh', exact: true }).filter({ visible: true }).click();
        await expect(page.getByText('Workspace details changed while you were editing. Review the latest details and reopen the form.', { exact: true })).toBeVisible();
        await expect(page.getByRole('textbox', { name: 'Business name', exact: true })).toHaveCount(0);
        await page.getByRole('button', { name: 'Edit workspace details', exact: true }).click();
        await expect(page.getByRole('textbox', { name: 'Business name', exact: true })).toHaveValue('Authoritative current name');
        await expect(page.getByRole('button', { name: 'Adama, Ethiopia', exact: true })).toBeVisible();
        expect(posts).toBe(1);
        await page.screenshot({ path: info.outputPath('native-workspace-conflict-320.png') });
    }
    finally {
        await owned.cleanup();
    }
});
test('mobile workspace creation recovers the exact committed workspace after a lost response', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile-chromium', 'The native recovery journey is exercised once on the phone project.');
    const owned = await fixture(page, false), endpoint = '/api/business-workspaces';
    let posts = 0;
    try {
        await page.goto('/workspaces?start=business');
        await page.getByRole('textbox', { name: 'Business name', exact: true }).fill('Expo second created');
        await page.getByRole('textbox', { name: 'Business username', exact: true }).fill(owned.handle);
        const lost = async (route: any) => { if (route.request().method() !== 'POST') {
            await route.continue();
            return;
        } posts++; const saved = await sameOriginFetch(route); expect(saved.status(), JSON.stringify(await saved.json())).toBe(201); await route.abort(); };
        await page.route(url => url.pathname === endpoint, lost);
        await page.getByRole('button', { name: 'Create workspace', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Refresh', exact: true }).filter({ visible: true })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Create workspace', exact: true })).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Your workspaces', exact: true })).toBeDisabled();
        await page.screenshot({ path: info.outputPath('native-workspace-create-unknown-320.png') });
        await page.unroute(url => url.pathname === endpoint, lost);
        await page.getByRole('button', { name: 'Refresh', exact: true }).filter({ visible: true }).click();
        const current = checked(await owned.db.rpc('business_workspace_context', { actor_user_id: owned.actor.id }));
        const rows = current.workspaces.filter((row: any) => row.handle === owned.handle);
        expect(rows).toHaveLength(1);
        expect(posts).toBe(1);
        await expect(page).toHaveURL(new RegExp('view=private&workspace=' + rows[0].id));
        await expect(page.getByRole('progressbar').filter({ visible: true })).toHaveCount(0);
        await page.screenshot({ path: info.outputPath('native-workspace-create-recovered-320.png') });
    }
    finally {
        await owned.cleanup();
    }
});
test('mobile new Support chat recovers one committed conversation after response loss', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile-chromium', 'The native recovery journey is exercised once on the phone project.');
    const owned = await fixture(page, false), endpoint = '/api/mobile/support';
    let posts = 0;
    try {
        await page.goto('/support');
        await page.getByRole('button', { name: 'New chat', exact: true }).click();
        await page.getByRole('textbox', { name: 'What do you need help with?', exact: true }).fill('Second-pass account help');
        const lost = async (route: any) => { if (route.request().method() !== 'POST') {
            await route.continue();
            return;
        } posts++; const saved = await sameOriginFetch(route); expect(saved.status(), JSON.stringify(await saved.json())).toBe(201); await route.abort(); };
        await page.route(url => url.pathname === endpoint, lost);
        await page.getByRole('button', { name: 'Send to support', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Send to support', exact: true })).toBeDisabled();
        await expect(page.getByRole('textbox', { name: 'What do you need help with?', exact: true })).toHaveValue('Second-pass account help');
        await page.screenshot({ path: info.outputPath('native-support-unknown-320.png') });
        await page.unroute(url => url.pathname === endpoint, lost);
        await page.getByRole('button', { name: 'Refresh Support', exact: true }).click();
        await expect(page.getByRole('link', { name: 'Continue chat', exact: true })).toBeVisible();
        await page.getByRole('link', { name: 'Continue chat', exact: true }).click();
        await expect(page.getByText('Second-pass account help', { exact: true }).filter({ visible: true })).toBeVisible();
        const saved = checked(await owned.db.from('support_conversations').select('id').eq('customer_user_id', owned.actor.id));
        expect(saved).toHaveLength(1);
        expect(posts).toBe(1);
        await page.screenshot({ path: info.outputPath('native-support-recovered-320.png') });
    }
    finally {
        await owned.cleanup();
    }
});
test('mobile Past chats returns to its history page', async ({page},info) => {
    test.skip(info.project.name !== 'mobile-chromium', 'The native history journey is exercised once on the phone project.');
    const owned = await fixture(page, false);
    const conversations = Array.from({length:11}, (_,index) => {
        const updated = new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString();
        return {id:randomUUID(), customer_user_id:owned.actor.id, category:'ACCOUNT', status:'CLOSED', personal_request:true,
            created_at:updated, updated_at:updated, last_message_at:updated, closed_at:updated};
    });
    const oldest = conversations[0], message = 'Previous account conversation on page two';
    try {
        checked(await owned.db.from('support_conversations').insert(conversations));
        checked(await owned.db.from('support_messages').insert({conversation_id:oldest.id, sender_user_id:owned.actor.id, body:message, created_at:oldest.created_at}));
        const readHistory = (number: string) => page.waitForResponse(response => {
            const url=new URL(response.url());
            return url.pathname==='/api/mobile/support'&&url.searchParams.get('page')===number&&response.request().method()==='GET';
        },{timeout:30000});
        const firstRead=readHistory('1');
        await page.goto('/support',{waitUntil:'domcontentloaded'});
        const firstResponse=await firstRead;
        expect(firstResponse.status()).toBe(200);
        const firstPage=await firstResponse.json();
        expect(firstPage).toMatchObject({page:1,pageCount:2});
        expect(firstPage.history).toHaveLength(10);
        await expect(page.getByText('Page 1 of 2',{exact:true})).toBeVisible();
        const nextRead=readHistory('2');
        await page.getByRole('button',{name:'Next chats',exact:true}).click();
        const nextResponse=await nextRead;
        expect(nextResponse.status()).toBe(200);
        expect(await nextResponse.json()).toMatchObject({page:2,pageCount:2,history:[{id:oldest.id}]});
        await expect(page.getByText('Page 2 of 2',{exact:true})).toBeVisible();
        await page.getByRole('link',{name:'View past chat',exact:true}).click();
        await expect(page).toHaveURL(url=>url.pathname==='/support-chat'&&url.searchParams.get('id')===oldest.id&&url.searchParams.get('page')==='2');
        await expect(page.getByText(message,{exact:true}).filter({visible:true})).toBeVisible();
        await page.getByRole('link',{name:'Back to past chats',exact:true}).click();
        await expect(page).toHaveURL(url=>url.pathname==='/support'&&url.searchParams.get('page')==='2');
        await expect(page.getByText('Page 2 of 2',{exact:true}).filter({visible:true})).toBeVisible();
        await expect(page.getByText(message,{exact:true}).filter({visible:true})).toBeVisible();
        await page.getByRole('link',{name:'View past chat',exact:true}).click();
        await page.getByRole('link',{name:'Return to Support to start a new chat',exact:true}).click();
        await expect(page).toHaveURL(url=>url.pathname==='/support'&&!url.searchParams.has('page'));
        await expect(page.getByText('Page 1 of 2',{exact:true}).filter({visible:true})).toBeVisible();
    } finally {
        await owned.cleanup();
    }
});
test('mobile vehicle sharing holds unknown decisions and rereads the exact saved grants', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile-chromium', 'The native recovery journey is exercised once on the phone project.');
    await expoFixtureLogin(page, 'owner-01@providers.loadgistic.test');
    let posts = 0;
    const network = (response: any) => new URL(response.url()).pathname === '/api/mobile/network' && response.request().method() === 'GET';
    const initialRead = page.waitForResponse(network);
    await page.goto('/network?view=vehicles&vehicle=LG-VEH-F0102');
    const initial = await (await initialRead).json();
    const manage = page.getByRole('button', { name: /^(Share with connection|Manage vehicle sharing)$/ });
    await expect(manage).toBeVisible();
    await manage.click();
    const remove = page.getByRole('button', { name: 'Remove', exact: true }).first();
    await expect(remove).toBeVisible();
    const endpoint = (url: URL) => url.pathname === '/api/account-vehicle-shares' || url.pathname === '/api/business-capacity-shares';
    const lost = async (route: any) => { posts++; await route.abort(); };
    await page.route(endpoint, lost);
    await remove.click();
    await page.getByRole('button', { name: 'Remove access', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeVisible();
    await expect(remove).toBeDisabled();
    // The deep link returns to the previous view, not the roster's first page.
    const back = page.getByRole('button', { name: 'Back', exact: true });
    await expect(back).toBeDisabled();
    await expect(page.getByTestId('action-confirmation')).toBeHidden();
    await page.screenshot({ path: info.outputPath('native-sharing-unknown-320.png') });
    await page.unroute(endpoint, lost);
    const refreshedRead = page.waitForResponse(network);
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    const refreshed = await (await refreshedRead).json();
    expect(refreshed.vehicles).toEqual(initial.vehicles);
    await expect(back).toBeEnabled();
    await expect(remove).toBeEnabled();
    expect(posts).toBe(1);
    await page.screenshot({ path: info.outputPath('native-sharing-refreshed-320.png') });
});
test('mobile uninterrupted browser creates workspace, submits evidence and opens Support', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile-chromium', 'The native recovery journey is exercised once on the phone project.');
    const owned = await fixture(page, false);
    try {
        await page.goto('/workspaces?start=business');
        await page.getByRole('textbox', { name: 'Business name', exact: true }).fill('Expo second normal');
        await page.getByRole('textbox', { name: 'Business username', exact: true }).fill(owned.handle);
        const created = page.waitForResponse(response => new URL(response.url()).pathname === '/api/business-workspaces' && response.request().method() === 'POST');
        await page.getByRole('button', { name: 'Create workspace', exact: true }).click();
        const result = await created;
        expect(result.status()).toBe(201);
        const saved = await result.json();
        expect(saved.handle).toBe(owned.handle);
        expect(result.request().postDataJSON()?.kind).toBe('LOGISTICS_PROVIDER');
        await expect(page).toHaveURL(url=>url.pathname==='/'&&url.searchParams.get('view')==='private'&&url.searchParams.get('workspace')===saved.id);
        await page.goto('/business-account');
        await page.getByRole('button', { name: 'Documents', exact: true }).click();
        await page.getByRole('button', { name: 'Submit document', exact: true }).click();
        await page.getByRole('radio', { name: 'Business location proof', exact: true }).click();
        await page.getByRole('textbox', { name: 'Document name', exact: true }).fill('Uninterrupted address evidence');
        const bytes = await sharp({ create: { width: 128, height: 96, channels: 3, background: '#155eef' } }).png().toBuffer();
        await chooseFile(page, bytes);
        const posted = page.waitForResponse(response => new URL(response.url()).pathname === `/api/business-workspaces/${saved.id}/documents` && response.request().method() === 'POST');
        await page.getByRole('button', { name: 'Send for review', exact: true }).click();
        expect((await posted).status()).toBe(200);
        await expect(page.getByText('Document submitted for review.', { exact: true })).toBeVisible();
        await page.getByRole('button', { name: 'Submitted documents', exact: true }).click();
        await expect(page.getByText('Uninterrupted address evidence', { exact: true })).toBeVisible();
        await page.getByRole('button', { name: 'Documents', exact: true }).click();
        await page.goto('/support');
        await page.getByRole('button', { name: 'New chat', exact: true }).click();
        await page.getByRole('textbox', { name: 'What do you need help with?', exact: true }).fill('Uninterrupted account help');
        const support = page.waitForResponse(response => new URL(response.url()).pathname === '/api/mobile/support' && response.request().method() === 'POST');
        await page.getByRole('button', { name: 'Send to support', exact: true }).click();
        expect((await support).status()).toBe(201);
        await expect(page).toHaveURL(/support-chat/);
        await expect(page.getByText('Uninterrupted account help', { exact: true }).filter({ visible: true })).toBeVisible();
        const context = checked(await owned.db.rpc('business_workspace_context', { actor_user_id: owned.actor.id }));
        expect(context.workspaces.filter((row: any) => row.handle === owned.handle)).toHaveLength(1);
        expect(checked(await owned.db.from('verification_requests').select('id').eq('submitted_by', owned.actor.id).eq('subject_id', saved.id))).toHaveLength(1);
        expect(checked(await owned.db.from('support_conversations').select('id').eq('customer_user_id', owned.actor.id))).toHaveLength(1);
        await page.screenshot({ path: info.outputPath('native-uninterrupted-saves-320.png') });
    }
    finally {
        await owned.cleanup();
    }
});
