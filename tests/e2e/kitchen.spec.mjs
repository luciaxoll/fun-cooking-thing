import { test, expect } from '@playwright/test';
import { platform } from './platform.mjs';

let api;
test.beforeAll(async()=>{ api=await platform(); });
test.afterAll(async()=>{ await api?.stop(); });
const photo = {
  name:'soup.png', mimeType:'image/png',
  buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')
};
async function login(page, mode='Sign in') {
  await page.goto('/account');
  await page.getByLabel('Email').fill(api.user.email);
  await page.getByLabel('Password').fill('test-kitchen');
  await page.getByRole('button',{name:mode}).click();
  if (mode === 'Sign in') await expect(page.getByRole('link',{name:'Account'})).toBeVisible();
}

test('registration, PKCE confirmation, sign out and sign in',async({page})=>{
  await login(page,'Create account');
  await expect(page.getByRole('status')).toContainText('Check your email');
  await page.goto('/?code=local-confirm');
  await page.getByRole('link',{name:'Account'}).click();
  await page.getByRole('button',{name:'Sign out'}).click();
  await expect(page.getByRole('link',{name:'Sign in',exact:true})).toBeVisible();
  await login(page);
  await page.reload();
  await expect(page.getByRole('button',{name:'Say hello to Mochi'})).toBeVisible();
});

test('filter recipes, save a custom dish, reopen the fridge and buy furniture', async({page})=>{
  await login(page);
  await page.goto('/?tab=cook');
  await page.getByText('Browse all recipes').click();
  await page.getByLabel('Cuisine').selectOption('Chinese');
  await page.getByRole('button',{name:'Filter recipes'}).click();
  await expect(page).toHaveURL(/cuisines=Chinese/);
  const catalog=page.locator('#recipes > details');
  if (!await catalog.locator('article').first().isVisible()) await page.getByText('Browse all recipes').click();
  await expect(catalog.locator('article')).toHaveCount(2);
  await page.getByLabel('Dish name').fill('Sunday soup');
  await page.locator('section.card input[type=file]').first().setInputFiles(photo);
  await page.getByRole('button',{name:'Save to fridge'}).click();
  await expect(page.getByRole('status')).toContainText('+5 points');
  await page.reload();
  await page.getByRole('button',{name:/Sunday soup/}).click();
  await expect(page.getByRole('dialog')).toContainText('Sunday soup');
  await page.keyboard.press('Escape');
  await page.goto('/?tab=shop');
  await page.getByRole('button',{name:/Daisy rug/}).click();
  await page.getByRole('button',{name:'Buy for 5 pts'}).click();
  const rug = page.getByRole('button',{name:'Manage Daisy rug'});
  await rug.press('Enter'); // Mochi sits on the center of the rug.
  await page.getByRole('button',{name:'Put away'}).click();
  await expect(page.getByRole('status')).toContainText('put away');
  await page.goto('/?tab=shop');
  await page.getByRole('button',{name:/Daisy rug.*In storage/}).click();
  await page.getByRole('button',{name:'Place in room'}).click();
  await expect(rug).toBeVisible();
  await page.goto('/account');
  await page.getByRole('button',{name:'Sign out'}).click();
  await expect(page.getByRole('link',{name:'Sign in',exact:true})).toBeVisible();
  await login(page);
  await expect(rug).toBeVisible();
});
