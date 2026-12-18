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
  await page.locator('#recipes').getByLabel('Cuisine').selectOption('Chinese');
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

test('pet reacts, wears an earned bow across sessions and celebrates without extra rewards',async({page})=>{
  await login(page);
  const capybara=page.locator('.room-reader .mochi');
  const action=name=>page.getByRole('button',{name,exact:true});
  await action('Say hello to Mochi').click();
  await expect(capybara).toHaveAttribute('data-mood','greet');
  await action('Pet').click();
  await expect(capybara).toHaveAttribute('data-mood','happy');
  await action('Nap').click();
  await expect(capybara).toHaveAttribute('data-mood','sleep');
  await action('Wake up').click();
  await action('Feed').click();
  await expect(capybara).toHaveAttribute('data-mood','excited');
  await page.getByText('Customize pet',{exact:true}).click();
  await expect(page.getByLabel('3D appearance').locator('option:checked')).toHaveText('Mochi (capybara)');
  await expect(page.getByRole('radio',{name:/Berry bow/})).toBeDisabled();
  const form=await prepare(page,'Sunday soup');
  await form.getByText('Save to fridge').click();
  await page.getByText('Return to my pet').click();
  await expect(page.locator('.pet-play')).toContainText('Sunday soup');
  await action('Feed').click();
  await expect(capybara).toHaveAttribute('data-mood','eat');
  await expect(page.locator('.pet-play')).toContainText('Thanks for sharing Sunday soup');
  await page.getByText('Customize pet',{exact:true}).click();
  await page.getByLabel('Pet name').fill('Peaches');
  await page.getByRole('radio',{name:/Berry bow/}).check();
  await action('Save name and outfit').click();
  await expect(action('Say hello to Peaches')).toBeVisible();
  await expect(capybara).toHaveAttribute('data-item','bow');
  await expect(page.getByRole('radio',{name:/Berry bow/})).toBeChecked();
  await expect(page.getByLabel('Pet name')).toHaveValue('Peaches');
  await page.goto('/account');
  await action('Sign out').click();
  await expect(page.getByRole('link',{name:'Sign in',exact:true})).toBeVisible();
  await login(page);
  await expect(action('Say hello to Peaches')).toBeVisible();
  await expect(capybara).toHaveAttribute('data-item','bow');
  await expect(page.locator('.point-line')).toContainText('5 pts');
  const next=await prepare(page,'Sunday soup');
  await next.getByText('Save to fridge').click();
  await expect(page.getByRole('img',{name:'Peaches celebrating'}).locator('.mochi[data-mood=celebrate]')).toHaveAttribute('data-item','bow');
  await expect(page.getByRole('dialog')).toContainText('10 points to spend');
  await page.getByText('Return to my pet').click();
  await page.getByText('Customize pet',{exact:true}).click();
  await page.getByRole('radio',{name:'No accessory'}).check();
  await action('Save name and outfit').click();
  await expect(capybara).toHaveAttribute('data-item','');
  await expect(page.getByRole('radio',{name:'No accessory'})).toBeChecked();
  await action('Save appearance').click();
  await expect(page.getByText('Pet appearance saved.')).toBeVisible();
  await page.reload();
  await expect(action('Say hello to Peaches')).toBeVisible();
  await expect(capybara).toHaveAttribute('data-item','');
  await expect(page.locator('.point-line')).toContainText('10 pts');
  expect(await dishCount()).toBe(2);
});

test('mobile wardrobe and motion preferences work without WebGL',async({page})=>{
  await page.setViewportSize({width:360,height:780});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...args) {
      return kind.includes('webgl') ? null : original.call(this,kind,...args);
    };
  });
  await login(page);
  await page.getByText('Customize pet',{exact:true}).click();
  await expect(page.getByText('3D view unavailable')).toBeVisible();
  await expect(page.locator('.pet-fallback .mochi')).toBeVisible();
  await expect(page.locator('.room-reader .mochi-hop')).toHaveCSS('animation-name','none');
  await page.getByLabel('Pet name').fill('小桃');
  await page.getByText('Save name and outfit').click();
  await expect(page.getByRole('button',{name:'Say hello to 小桃'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('starter 3D viewer can pause and turn with a drag on WebGL devices',async({page})=>{
  await login(page);
  test.skip(!await page.evaluate(()=>Boolean(document.createElement('canvas').getContext('webgl2'))),'WebGL2 unavailable');
  await page.getByText('Customize pet',{exact:true}).click();
  const canvas = page.locator('.pet-settings canvas');
  await expect(canvas).toBeVisible();
  await page.getByText('Pause bounce').click();
  await expect(page.getByText('Play bounce')).toBeVisible();
  await canvas.scrollIntoViewIfNeeded();
  const box=await canvas.boundingBox();
  const before=await canvas.screenshot();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width/2+95,box.y+box.height/2+24,{steps:8});
  await page.mouse.up();
  await expect.poll(async()=> (await canvas.screenshot()).equals(before)).toBe(false);
  await page.getByText('Play bounce').click();
  await expect(page.getByText('Pause bounce')).toBeVisible();
});

test('custom tags earn weekly stamps, repeat dishes level up and furniture does not spend levels',async({page})=>{
  await login(page);
  await expect(page.locator('.milestones')).toContainText('Kitchen Beginner');
  for (let i=1;i<=5;i++) {
    const form=await prepare(page,'Brunch');
    if (i===1) {
      await form.getByText('Meal and cuisine').click();
      await form.getByLabel('Meal type').selectOption('Breakfast');
      await form.getByLabel('Dish cuisine').fill('Thai');
      await form.getByText('Ingredients and steps').click();
      await form.getByLabel('Ingredients, one per line').fill('Ginger');
    }
    await form.getByText('Save to fridge').click();
    const reward=page.getByRole('dialog');
    await expect(reward).toContainText('+5 points');
    if (i===1) await expect(reward).toContainText('Early bird');
    if (i===5) await expect(reward).toContainText('Level 2 · Home Cook');
  }
  await page.getByText('Return to my pet').click();
  await expect(page.locator('.milestones')).toContainText('1 of 3 different dishes');
  await expect(page.locator('.stamp-count')).toContainText('4 stamps collected');
  await page.getByText('Achievements ·').click();
  await expect(page.locator('.goal-list li').filter({hasText:'Early bird'})).toContainText('Earned');
  await page.getByText('Cooking levels and room upgrades').click();
  await expect(page.locator('.journey-ladder')).toContainText('Countryside home');
  for (const width of [320,390,768,1280]) {
    await page.setViewportSize({width,height:850});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await page.goto('/?tab=shop');
  await page.getByRole('button',{name:/Daisy rug/}).click();
  await page.getByRole('button',{name:'Buy for 5 pts'}).click();
  await expect(page.locator('.milestones')).toContainText('Home Cook');
  await expect(page.locator('.point-line')).toContainText('20 pts');
  await page.getByText('Achievements ·').click();
  await expect(page.locator('.goal-list li').filter({hasText:'Moving in'})).toContainText('Earned');
});

test('room decorations and goals stay in sync with saved history and shop preview',async({page})=>{
  await login(page);
  await page.setViewportSize({width:1280,height:850});
  let start=1;
  for (const [stage,n,title] of [[3,15,'Expanded cottage'],[4,30,'Dream kitchen'],[5,60,'Countryside home']]) {
    await api.db.admin.query(`insert into check_ins(user_id,recipe_title,photo_path,cooked_on)
      select $1,'Recipe '||i,'fixture-'||i,current_date from generate_series($2::int,$3::int) i`,[api.user.id,start,n]);
    start=n+1;
    await page.reload();
    await expect(page.locator('.home-rank strong')).toHaveText(title);
    await expect(page.locator('[data-room="'+stage+'"] .room-decor')).toBeVisible();
  }
  await page.getByText('Achievements ·').click();
  await page.setViewportSize({width:375,height:820});
  await page.goto('/?tab=shop');
  await page.getByRole('button',{name:/Daisy rug/}).click();
  await expect(page.getByRole('dialog').locator('[data-room="5"] .room-decor')).toBeVisible();
});

test('older project can still log and earn points without progression RPCs',async({page})=>{
  api.legacy=true;
  await login(page);
  await expect(page.locator('.cook-journal')).toHaveCount(0);
  await expect(page.locator('.room-progress')).toContainText('0 of 3');
  const form=await prepare(page,'Tea');
  await expect(form.locator('[name=cuisine]')).toHaveCount(0);
  await form.getByText('Save to fridge').click();
  await expect(page.getByRole('dialog')).toContainText('5 points to spend');
  expect(await dishCount()).toBe(1);
  await page.goto('/?tab=fridge');
  await expect(page.getByText(/Magnet changes stay/)).toBeVisible();
  await page.getByRole('button',{name:/Tea/}).click();
  await page.getByRole('button',{name:'Hide magnet'}).click();
  await page.getByText('Yes, hide magnet').click();
  await expect(page.getByText('Hidden magnets on this page')).toBeVisible();
  api.legacy=false;
  await page.reload();
  await expect(page.getByText('Hidden magnets (1)')).toBeVisible();
});

test('tour can be skipped and replayed, and seasonal previews never buy pieces',async({page})=>{
  await login(page);
  await page.getByRole('button',{name:'Skip tour'}).click();
  await page.reload();
  await page.getByRole('button',{name:'Kitchen tour'}).click();
  for (const title of ['Cook something you love','Collect five points','Make the cottage yours','more room']) {
    await page.getByRole('button',{name:'Next',exact:true}).click();
    await expect(page.locator('.tour h2')).toContainText(title);
  }
  await page.getByRole('button',{name:'Finish tour'}).click();
  await page.getByRole('link',{name:'Shop',exact:true}).click();
  await expect(page.locator('.bottom-tabs [aria-current]')).toHaveText('Shop');
  await page.getByRole('button',{name:/Autumn/}).click();
  await expect(page.locator('.goods li')).toHaveCount(3);
  await page.getByLabel('Category').selectOption('Decor');
  await expect(page.locator('.goods li')).toHaveCount(1);
  await page.getByRole('button',{name:/Mushroom lamp/}).click();
  const dialog=page.getByRole('dialog');
  await expect(dialog).toContainText('5 more points');
  await dialog.getByText('Preview without item').click();
  await expect(dialog.locator('.piece-lamp')).toHaveCount(0);
  await dialog.getByText('Preview with item').click();
  await expect(dialog.locator('.piece-lamp')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.market-heading')).toContainText('0 pts');
  expect((await api.db.admin.query('select * from pet_furniture')).rowCount).toBe(0);
});

test('synced hidden magnets survive sessions, legacy import respects restores and filters precede pages',async({page,browser})=>{
  await login(page);
  await api.db.admin.query(`insert into check_ins(user_id,recipe_title,cooked_on,photo_path,cuisine_tags)
    select $1,'Soup '||i,'2026-12-10','soup-'||i,'{thai}' from generate_series(1,13) i`,[api.user.id]);
  const form=await prepare(page,'Peach tart');
  await form.getByRole('button',{name:'Save to fridge'}).click();
  await page.getByText('View my fridge',{exact:true}).click();
  await page.getByRole('button',{name:/Peach tart/}).click();
  await page.getByRole('button',{name:'Hide magnet',exact:true}).click();
  await page.getByText('Yes, hide magnet').click();
  await expect(page.getByText('Hidden magnets (1)')).toBeVisible();
  await expect(page.getByRole('button',{name:/Peach tart/})).toHaveCount(0);
  const other=await browser.newPage({baseURL:new URL(page.url()).origin});
  try {
    await login(other);
    await other.goto('/?tab=fridge&hidden=1');
    await other.getByRole('button',{name:/Peach tart/}).click();
    await other.getByText('Restore magnet').click();
    await expect(other.getByText('No hidden magnets here.')).toBeVisible();
  } finally { await other.close(); }
  const ids=(await api.db.admin.query("select id from check_ins where recipe_title in ('Peach tart','Soup 1')")).rows;
  await page.evaluate(({key,ids})=>localStorage.setItem(key,JSON.stringify(ids.map(r=>r.id))),
    {key:'little-kitchen:deleted-magnets:'+api.user.id,ids});
  await page.reload();
  await expect(page.getByText('Hidden magnets (1)')).toBeVisible();
  await expect(page.getByRole('button',{name:/Peach tart/})).toBeVisible();
  await page.getByText('Hidden magnets (1)').click();
  await page.getByRole('button',{name:/Soup 1\b/}).click();
  await page.getByText('Restore magnet').click();
  await expect(page.getByText('No hidden magnets here.')).toBeVisible();
  await page.getByText('Back to fridge').click();
  await expect(page.getByText('My magnets',{exact:true})).toBeVisible();
  await page.getByLabel('Dish name').fill('sOup');
  await page.getByLabel('Cooked on').fill('2026-12-10');
  await page.getByLabel('Cuisine').selectOption('thai');
  await page.getByRole('button',{name:'Search'}).click();
  await expect(page.getByText('Page 1 of 2 · 13 dishes')).toBeVisible();
  await page.getByText('Older →').click();
  await expect(page.locator('.photo-magnet')).toHaveCount(1);
  await expect(page.getByLabel('Cuisine')).toHaveValue('thai');
  expect(await dishCount()).toBe(14);
  await page.goto('/');
  await expect(page.locator('.point-line')).toContainText('70 pts');
});

test('recipe search, favorite toggle and pagination work across reloads',async({page})=>{
  await login(page);
  await api.db.admin.query(`insert into recipes(title,ingredients,steps,servings,meals,cuisines,goals,published)
    select 'Pasta '||i,'{Basil}','{Mix}',1,'{Lunch}','{Italian}','{Everyday}',true from generate_series(1,8) i`);
  await page.goto('/?tab=cook');
  const pick=page.locator('#recipes > article').first();
  await expect(pick).toContainText('3 min prep');
  await expect(pick).toContainText('7 min cook');
  await pick.getByRole('button',{name:/Favorite Banana/}).click();
  await expect(pick.locator('.favorite button')).toHaveAttribute('aria-pressed','true');
  await page.reload();
  await page.getByText('Browse all recipes').click();
  await page.getByLabel('Favorites only').check();
  await page.getByRole('button',{name:'Filter recipes'}).click();
  const list=page.locator('#browse article');
  await expect(list).toHaveCount(1);
  await list.getByRole('button',{name:/Favorite Banana/}).click();
  await expect(page.getByText(/No favorites match/)).toBeVisible();
  await page.getByLabel('Favorites only').uncheck();
  await page.getByLabel('Recipe name').fill('pAsTa');
  await page.getByRole('button',{name:'Filter recipes'}).click();
  await expect(list).toHaveCount(6);
  await page.getByText('Next →').click();
  await expect(list).toHaveCount(2);
  await expect(page.getByLabel('Recipe name')).toHaveValue('pAsTa');
  await list.first().getByText('View recipe').click();
  await list.first().getByLabel('Basil').check();
  expect(await dishCount()).toBe(0);
});

test('all tabs fit phones, tablets and desktop with a long recipe title',async({page})=>{
  await login(page);
  await api.db.admin.query("update recipes set title=repeat('Z',120) where recommended_week is not null");
  for (const tab of ['pet','shop','cook','fridge']) {
    await page.goto('/?tab='+tab);
    await expect(page.locator('.bottom-tabs [aria-current]')).toBeVisible();
    if (tab==='cook') await page.getByText('Browse all recipes').click();
    for (const width of [320,390,768,1024,1280]) {
      await page.setViewportSize({width,height:850});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tab+' at '+width).toBe(true);
    }
  }
});

test('mobile furniture colors persist across storage, sessions and expansion', async({page})=>{
  await page.setViewportSize({width:375,height:812});
  const seed = async (from,to)=>api.db.admin.query(`insert into check_ins(user_id,recipe_title,photo_path,cooked_on)
    select $1,'Meal '||i,'finish-'||i,current_date from generate_series($2::int,$3::int) i`,[api.user.id,from,to]);
  await seed(1,1);
  await login(page);
  const button = name=>page.getByRole('button',{name});
  const room = page.locator('.piece-rug');
  const paint = room.locator('canvas');
  await page.goto('/?tab=shop');
  await page.getByLabel('Category').selectOption('Decor');
  await expect(page.locator('.goods li')).toHaveCount(2);
  await button(/Daisy rug/).click();
  await button('Blueberry blue').click();
  await expect(paint).toBeVisible();
  const preview = await paint.evaluate(c=>c.toDataURL());
  await button('Buy for 5 pts').click();
  await expect(button('Manage Daisy rug')).toBeVisible();
  await expect(paint).toBeVisible();
  expect(await paint.evaluate(c=>c.toDataURL())).toBe(preview);
  await room.press('Enter');
  await button('Put away').click();
  await expect(page.getByRole('status')).toContainText('put away');
  await page.goto('/?tab=shop');
  await button(/My furniture/).click();
  await button(/Spring.*1 of 3 owned/).click();
  await expect(page.locator('.goods li')).toHaveCount(1);
  await button(/Daisy rug/).click();
  await expect(button('Blueberry blue')).toHaveAttribute('aria-pressed','true');
  await button('Original').click();
  await button('Cancel').click();
  await expect(button('Blueberry blue')).toHaveAttribute('aria-pressed','true');
  await button('Strawberry pink').click();
  await button('Save color').click();
  await expect(page.getByRole('status')).toContainText('color saved');
  await page.reload();
  await button(/Daisy rug.*In storage/).click();
  await expect(button('Strawberry pink')).toHaveAttribute('aria-pressed','true');
  await button('Place in room').click();
  await expect(room.locator('[data-variant=rose] canvas')).toBeVisible();
  await seed(2,15);
  await page.goto('/account');
  await button('Sign out').click();
  await expect(page.getByRole('link',{name:'Sign in',exact:true})).toBeVisible();
  await login(page);
  await expect(page.locator('[data-room="3"] .piece-rug [data-variant=rose] canvas')).toBeVisible();
  await room.press('Enter');
  await button('Original').click();
  await button('Save color').click();
  await expect(page.getByRole('status')).toContainText('color saved');
  await expect(button('Manage Daisy rug')).toBeVisible();
  await expect(paint).toHaveCount(0);
});
