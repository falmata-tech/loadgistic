import type {Page} from 'playwright-core';
import {expect} from './browser-test';

export const trackingCameraLaunchOptions={args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']};

export async function stageTrackingCameraPhoto(page:Page){
  await page.context().grantPermissions(['camera']);
  const open=page.getByRole('button',{name:'Open camera',exact:true});
  await expect(open).toBeEnabled();
  const [capture]=await Promise.all([
    page.waitForResponse(response=>new URL(response.url()).pathname==='/api/tracking/shipment-proof/capture'
      &&response.request().method()==='POST'),
    open.click()
  ]);
  const result=await capture.json();
  expect(capture.status(),result.error?.code||'Camera session should start').toBe(201);
  const camera=page.getByRole('dialog',{name:'Take a shipment photo'});
  await expect(camera.getByLabel('Live camera preview')).toBeVisible();
  const shutter=camera.getByRole('button',{name:'Take photo',exact:true});
  await expect(shutter).toBeEnabled();
  await shutter.click();
  await camera.getByRole('button',{name:'Use photo',exact:true}).click();
  await expect(camera).toHaveCount(0);
}
