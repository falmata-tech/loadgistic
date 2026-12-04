import {exercisePublicDirectoryFilters} from './directory-filter-helper';
import {test,expect} from './browser-test';
const preview=process.env.EXPO_WEB_BASE_URL||'http://localhost:8084';
test('Expo discovery and private example map keep business signup reachable at phone sizes',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium');test.setTimeout(120_000);
 const privateReads:string[]=[];page.on('request',r=>{const path=new URL(r.url()).pathname;if(/^\/api\/(?:business-workspaces\/[^/]+\/capacity|mobile\/(?:visitor\/capacity|account-capacity))/.test(path))privateReads.push(path);});
 for(const width of [390,320]){
  await page.setViewportSize({width,height:width===320?640:844});await page.goto(preview+'/');
  const directory=page.getByTestId('transporter-directory');await expect(directory.locator('[data-marker-id]').first()).toBeVisible({timeout:60000});
  await exercisePublicDirectoryFilters(page,true);
  await directory.getByRole('button',{name:'Directory filters (1)',exact:true}).click();await expect(directory.getByTestId('directory-filters').getByRole('heading',{name:'Directory filters'})).toBeVisible();
  await directory.getByRole('button',{name:'Clear filters',exact:true}).click();
  await directory.getByRole('button',{name:'Close',exact:true}).click();await directory.getByRole('button',{name:'Find transporters',exact:true}).click();
  await directory.getByRole('textbox',{name:'Search transporters'}).fill('abebe-owner-operator');await directory.getByRole('button',{name:'Abebe',exact:true}).click();
  await expect(directory.getByRole('link',{name:'View transporter profile'})).toHaveAttribute('href',/transporter\?handle=/);
  const dispatch=directory.getByRole('link',{name:'Dispatch this vehicle',exact:true});
  await expect(dispatch).toHaveCount(1);
  await expect(dispatch).toHaveAttribute('href','/signup?setup=business');
  await expect(directory.getByText('Connect to check availability, space, location, and routes.',{exact:true})).toBeVisible();
  if(width===390){
   const headings=await directory.getByTestId('directory-provider-card').getByRole('heading').allTextContents();
   await dispatch.click();
   await expect(page).toHaveURL(url=>url.pathname==='/signup'&&url.searchParams.get('setup')==='business');
   await expect(page.getByRole('radio',{name:'Plan freight with your transporters',exact:true})).toHaveAttribute('aria-checked','true');
   await page.goBack();
   await expect(dispatch).toBeVisible({timeout:30000});
   await expect(directory.getByTestId('directory-provider-card').getByRole('heading')).toHaveText(headings);
   await directory.getByRole('link',{name:'View transporter profile',exact:true}).click();
   const profile=page.getByTestId('profile-fleet-map');
   await expect(profile.getByRole('link',{name:'Dispatch this vehicle',exact:true})).toBeVisible({timeout:30000});
   await page.goBack();
   await expect(dispatch).toBeVisible({timeout:30000});
  }else await dispatch.click({trial:true});
  await page.getByRole('tab',{name:'Your Dispatch Network',exact:true}).click();await expect(page.getByRole('tab',{name:'Your Dispatch Network'})).toHaveAttribute('aria-selected','true');
  await expect(page.getByTestId('capacity-map-workspace')).toBeVisible();
  await expect(page.getByText('See how your private network can work. Explore sample vehicle updates, then create an account to connect with transporters and plan freight with your partners.',{exact:true})).toHaveCount(0);
  await expect(page.getByText('Example vehicles',{exact:true})).toHaveCount(0);
  const signup=page.getByRole('link',{name:'Build your own network',exact:true});await signup.click({trial:true});await expect(signup).toHaveAttribute('href','/signup?from=capacity&setup=business');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.screenshot({path:info.outputPath('expo-private-'+width+'.png')});await signup.click();
  await expect(page.getByRole('heading',{name:'Create an account',exact:true})).toBeVisible();
  await expect(page.getByText('Choose your account type, then verify your email.',{exact:true})).toBeVisible();
  await expect(page.getByText('Sign in to see vehicles your transport partners share with you.',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('radio',{name:'Plan freight with your transporters',exact:true})).toHaveAttribute('aria-checked','true');
 }
 expect(privateReads).toEqual([]);
});
