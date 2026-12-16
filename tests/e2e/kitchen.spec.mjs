import { test, expect } from '@playwright/test';
import { platform } from './platform.mjs';

let api;
test.beforeEach(async()=>{ api=await platform(); });
test.afterEach(async()=>{ await api?.stop(); });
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
  const reward = page.getByRole('dialog');
  await expect(reward).toContainText('+5 points');
  await expect(reward).toContainText('5 points to spend');
  await reward.getByText('View my fridge').click();
  await expect(page).toHaveURL(/tab=fridge/);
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

async function prepare(page,title) {
  await page.goto('/?tab=cook');
  const form = page.locator('section.card .dish-upload');
  await form.getByLabel('Dish name').fill(title);
  await form.locator('.photo-picker').setInputFiles(photo);
  await expect(form.getByAltText('Selected dish preview')).toBeVisible();
  return form;
}

async function dishCount() {
  return (await api.db.admin.query('select count(*)::int as n from check_ins')).rows[0].n;
}

test('mobile preview, replace, remove, retry and replay without extra points',async({page})=>{
  await page.setViewportSize({width:375,height:750});
  await page.emulateMedia({reducedMotion:'reduce'});
  await login(page);
  const form=await prepare(page,'Dumplings');
  const picker=form.locator('.photo-picker');
  const preview=form.getByAltText('Selected dish preview');
  const original=await preview.getAttribute('src');
  await picker.setInputFiles({...photo,name:'replacement.png'});
  await expect(preview).not.toHaveAttribute('src',original);
  await form.getByText('Remove photo').click();
  await expect(preview).toHaveCount(0);
  await picker.setInputFiles({...photo,buffer:Buffer.from('not a PNG')});
  await expect(form.getByRole('alert')).toContainText('does not match');
  await picker.setInputFiles(photo);
  await expect(preview).toBeVisible();
  await form.getByText('Ingredients and steps').click();
  await form.getByLabel('Ingredients').fill('Cabbage');
  await form.getByLabel('Steps').fill('Steam');
  await form.getByLabel('Cooking notes').fill('Try ginger');
  const save=form.getByRole('button',{name:'Save to fridge'});
  api.failNextSave=true;
  api.delay=450;
  await save.click();
  await expect(save).toBeDisabled();
  await expect(form.getByRole('status')).toContainText('Saving');
  await expect(form.getByRole('alert')).toContainText('Retry');
  await expect(form.getByLabel('Dish name')).toHaveValue('Dumplings');
  await expect(form.getByLabel('Cooking notes')).toHaveValue('Try ginger');
  await expect(form.getByLabel('Ingredients')).toHaveValue('Cabbage');
  await expect(form.getByLabel('Steps')).toHaveValue('Steam');
  await expect(preview).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await dishCount()).toBe(0);
  await save.dblclick();
  const reward=page.getByRole('dialog');
  await expect(reward).toContainText('5 points to spend');
  await expect(reward.getByAltText('Dumplings')).toBeVisible();
  await expect(reward.locator('.reward-pet')).toHaveCSS('animation-name','none');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(await reward.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await reward.getByText('Return to my pet').click();
  await expect(page.getByText('1 of 3 different dishes',{exact:false})).toBeVisible();
  await page.goBack();
  await page.reload();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await dishCount()).toBe(1);
});

test('recommended recipe, repeat custom dish and third distinct dish celebration',async({page})=>{
  await login(page);
  await page.goto('/?tab=cook');
  const weekly=page.locator('#recipes > article').first();
  await weekly.getByText('View recipe').click();
  await weekly.locator('.photo-picker').setInputFiles(photo);
  await weekly.getByRole('button',{name:'Check in'}).click();
  const reward=page.getByRole('dialog');
  await expect(reward).toContainText('+5 points');
  await reward.getByText('Add another dish').click();
  await expect(weekly.getByText('✓ Checked in')).toBeVisible();
  await expect(weekly.getByRole('button',{name:'Check in'})).toHaveCount(0);
  for (const title of ['Soup','Soup','Noodles']) {
    const form=await prepare(page,title);
    await form.getByRole('button',{name:'Save to fridge'}).click();
    await expect(reward).toContainText('+5 points');
    if (title==='Soup') {
      await expect(reward).toContainText('2 of 3 dishes');
      await reward.getByText('Add another dish').click();
    }
  }
  await expect(reward).toContainText('Your room grew!');
  await expect(reward).toContainText('20 points to spend');
  await reward.getByText('Return to my pet').click();
  await expect(page.getByText('Room expanded!')).toBeVisible();
  expect(await dishCount()).toBe(4);
});

test('recover a failed upload, then discard a different unfinished photo',async({page})=>{
  await login(page);
  for (const title of ['Bread','Toast']) {
    const form=await prepare(page,title);
    api.failNextSave=true;
    await form.getByRole('button',{name:'Save to fridge'}).click();
    await expect(form.getByRole('alert')).toContainText('Retry');
    await page.goto('/?tab=fridge');
    const recovery=page.locator('#unfinished .dish-upload');
    await expect(recovery).toHaveCount(1);
    if (title==='Bread') {
      await recovery.getByLabel('Dish name').fill(title);
      await recovery.getByRole('button',{name:'Save to fridge'}).click();
      await expect(page.getByRole('dialog')).toContainText('+5 points');
      await page.getByText('View my fridge',{exact:true}).click();
      await expect(page.getByRole('button',{name:/Bread/})).toBeVisible();
    } else {
      await recovery.getByText('Discard upload').click();
      await recovery.getByText('Cancel').click();
      await recovery.getByText('Discard upload').click();
      await recovery.getByText('Yes, discard photo').click();
      await expect(recovery).toHaveCount(0);
    }
    await page.reload();
    await expect(page.getByRole('button',{name:/Bread/})).toBeVisible();
    await expect(page.locator('#unfinished')).toHaveCount(0);
    expect(await dishCount()).toBe(1);
    expect((await api.db.admin.query('select * from storage.objects')).rowCount).toBe(1);
  }
});

test('retry after a lost receipt never grants another reward', async ({page}) => {
  await login(page);
  const form=await prepare(page,'Already saved');
  api.loseReceipt=true;
  const save=form.getByRole('button',{name:'Save to fridge'});
  await save.click();
  await expect(form.getByRole('alert')).toContainText('Retry');
  expect(await dishCount()).toBe(1);
  await save.click();
  await expect(form.getByRole('alert')).toContainText('already saved');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await dishCount()).toBe(1);
  await page.goto('/');
  await expect(page.getByText('5 pts',{exact:true})).toBeVisible();
});

test('upload card and reward fit phone, tablet and desktop',async({page})=>{
  await login(page);
  await page.goto('/?tab=cook');
  const form=page.locator('section.card .dish-upload');
  await expect(form.locator('[capture]')).toBeHidden();
  await form.getByLabel('Dish name').fill('A weekend lunch');
  await form.locator('.photo-picker').setInputFiles('public/cottage/room.webp');
  await expect(form.getByAltText('Selected dish preview')).toBeVisible();
  const sizes=[320,390,768,1280];
  for (const width of sizes) {
    await page.setViewportSize({width,height:850});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await form.getByRole('button',{name:'Save to fridge'}).click();
  const reward=page.getByRole('dialog');
  await expect(reward).toContainText('+5 points');
  for (const width of sizes) {
    await page.setViewportSize({width,height:740});
    expect(await reward.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  }
});
