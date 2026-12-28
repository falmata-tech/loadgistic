import type {Page} from 'playwright-core';
import {publicWorkspaceIntro} from '../../src/lib/platform-copy.js';
import {expect} from './browser-test';

type Client='web'|'expo';

export function workspaceIntroFor(page:Page,client:Client='web'){
  const width=page.viewportSize()!.width;
  const compact=client==='web'?width<=760:width<690;
  return compact
    ? {title:publicWorkspaceIntro.mobile,description:publicWorkspaceIntro.mobileDescription}
    : publicWorkspaceIntro;
}

export async function expectWorkspaceIntro(page:Page,client:Client,translate:(message:string)=>string=message=>message){
  const header=client==='web'?page.locator('[data-public-workspace]'):page.getByTestId('public-workspace-header').filter({visible:true});
  const {title,description}=workspaceIntroFor(page,client);
  const heading=header.getByRole('heading',{level:client==='web'?1:undefined});
  const guidance=header.getByText(translate(description),{exact:true});
  const actions=client==='web'?page.getByTestId('public-session-action'):page;
  const role=client==='web'?'link':'button';
  const signup=actions.getByRole(role,{name:translate('Sign up'),exact:true}).filter({visible:true});
  const signin=actions.getByRole(role,{name:translate('Sign in'),exact:true}).filter({visible:true});
  await expect(header.getByText(translate('Sign up'),{exact:true})).toHaveCount(0);
  await expect(header).toHaveCount(1);
  await expect(heading).toHaveAccessibleName(translate(title));
  // The web header contains both variants. Check the one visitors actually see.
  await expect(heading).toHaveText(translate(title),{useInnerText:true});
  await expect(heading).toBeInViewport({ratio:.99});
  await expect(guidance).toBeInViewport({ratio:.99});
  await expect(guidance).toHaveText(translate(description));
  for(const action of [signin,signup]){
    await expect(action).toHaveCount(1);
    await expect(action).toBeInViewport({ratio:.99});
    const bounds=await action.boundingBox();
    expect(bounds!.height).toBeGreaterThanOrEqual(44);
    expect(bounds!.width).toBeGreaterThanOrEqual(44);
  }
  if(client==='web'){
    // The wordmark becomes an icon on phones. Its hit area, the language
    // picker and both account links still need separate space in each locale.
    const controls=page.locator('header.unified-site-header').locator('a, select').filter({visible:true});
    await expect(controls).toHaveCount(4);
    const fits=await controls.evaluateAll(nodes=>{
      const rects=nodes.map(node=>node.getBoundingClientRect()).sort((a,b)=>a.left-b.left);
      return rects.every((rect,i)=>rect.width>=44 && rect.height>=44 &&
        rect.left>=0 && rect.right<=innerWidth+1 && (!i||rect.left>=rects[i-1].right-1));
    });
    expect(fits,'Guest navigation controls should fit without overlapping').toBe(true);
  }
  return signup;
}
