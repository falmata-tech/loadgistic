import {capacityIntroduction} from '../../src/lib/platform-copy.js';
import {test,expect} from './browser-test';
// Read-only local browser coverage; no fixtures, authentication, email or writes.
test('public search metadata and the unified shell preserve useful server HTML',async({page,request})=>{
 const documentResponse=await request.get('/');expect(documentResponse.status()).toBe(200);
 const html=await documentResponse.text();expect(html).toContain(capacityIntroduction.title);expect(html).toContain('href="/about"');expect(html).toContain('https://loadgistic.com');
 expect(documentResponse.headers()['x-robots-tag']).toContain('noindex');
 await page.goto('/');const areas=page.getByRole('navigation',{name:(page.viewportSize()?.width||0)>760?'Site navigation':'Mobile navigation'});
 await expect(page).toHaveTitle(capacityIntroduction.title+' | Loadgistic');
 await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content',capacityIntroduction.title+' | Loadgistic');
 await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute('content',capacityIntroduction.webDescription);
 expect(html).toMatch(/property="og:image" content="https:\/\/loadgistic\.com\/social-preview\.png"/);
 expect(html).toContain('application/ld+json');expect(html).toContain('https://schema.org');
 await expect(areas.getByRole('link',{name:'Transport Network',exact:true})).toHaveAttribute('aria-current','page');
 await page.getByTestId('public-session-action').getByRole('link',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/login$/);
 await areas.getByRole('link',{name:'Transport Network',exact:true}).click();await expect(page).toHaveURL(/\/$/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.goto('/?view=private&email=PRIVATE_EMAIL_SENTINEL');
 await expect(page).toHaveTitle(capacityIntroduction.privatePreviewTitle+' | Loadgistic');
 await expect(page.locator('meta[name="description"]')).toHaveAttribute('content',capacityIntroduction.privatePreviewDescription);
 await expect(page.locator('link[rel="canonical"],meta[property^="og:"],meta[name^="twitter:"]')).toHaveCount(0);
 await expect(page.getByTestId('private-capacity-entry')).toBeVisible();
 expect(await page.locator('main').innerText()).not.toContain('PRIVATE_EMAIL_SENTINEL');
 await page.getByTestId('public-session-action').locator('a[href="/login?from=shared-capacity"]').click();
 await expect(page).toHaveURL(/\/login\?from=shared-capacity/);expect(await page.locator('body').innerText()).not.toContain('PRIVATE_EMAIL_SENTINEL');
 const filtered=await request.get('/?status=EMPTY&q=PRIVATE_QUERY_SENTINEL');expect(filtered.status()).toBe(200);
 const filteredHtml=await filtered.text();expect(filteredHtml).toMatch(/name="robots" content="[^"]*noindex/);expect(filteredHtml).toMatch(/rel="canonical" href="https:\/\/loadgistic\.com\/?"/);
 const sitemap=await request.get('/sitemap.xml');expect(sitemap.status()).toBe(200);expect(await sitemap.text()).not.toContain('<loc>');
 const robots=await request.get('/robots.txt');expect(robots.status()).toBe(200);expect(await robots.text()).toContain('Disallow: /');
 const tracking=await request.get('/track');expect(tracking.status()).toBe(200);expect(tracking.headers()['x-robots-tag']).toContain('noindex');
 expect(await tracking.text()).toContain('<title>Track a shipment | Loadgistic</title>');
 const preview=await request.get('/social-preview.png');expect(preview.ok()).toBe(true);expect(preview.headers()['content-type']).toContain('image/png');
 const image=await preview.body(),dimensions=new DataView(image.buffer,image.byteOffset,image.byteLength);
 expect(dimensions.getUint32(16)).toBe(1200);expect(dimensions.getUint32(20)).toBe(630);
 const association=await request.get('/.well-known/assetlinks.json');expect(association.status()).toBe(200);
 expect(association.headers()['content-type']).toContain('application/json');
 expect((await association.json())[0].target.package_name).toBe('com.loadgistic.app');
 const listing=await request.get('/api/public/transporter-directory'),handle=(await listing.json()).items[0].handle;
 for(const legacy of ['/providers/','/companies/','/app/providers/']){
  const old=await request.get(`${legacy}${handle}?vehicle=LG-VEH-F0102&origin=capacity`,{maxRedirects:0});
  expect(old.status()).toBe(307);
  const target=new URL(old.headers().location,'https://loadgistic.com');
  expect(target.pathname).toBe('/@'+handle);expect(target.searchParams.get('vehicle')).toBe('LG-VEH-F0102');expect(target.searchParams.get('origin')).toBe('capacity');
 }
});
