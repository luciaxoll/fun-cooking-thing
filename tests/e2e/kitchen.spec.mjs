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
  await expect(catalog.locator('article')).toHaveCount(5);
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
  await expect(form.getByLabel('Cooking notes')).toBeHidden();
  await form.getByText('Dish details & notes').click();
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
  await expect(reward.locator('.room-reveal [data-room="1"]')).toBeVisible();
  await expect(reward.locator('.room-reveal [data-room="2"]')).toBeVisible();
  await expect(reward).toContainText('Cozy cottage');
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
  await page.getByRole('radio',{name:'No headwear'}).check();
  await action('Save name and outfit').click();
  await expect(capybara).toHaveAttribute('data-item','');
  await expect(page.getByRole('radio',{name:'No headwear'})).toBeChecked();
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
      await form.getByText('Dish details & notes').click();
      await form.getByLabel('Meal type').selectOption('Breakfast');
      await form.getByLabel('Dish cuisine').fill('Thai');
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
  await page.getByText('View challenges').click();
  await expect(page.locator('.goal-list').first()).toBeVisible();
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

test('tour can be skipped and replayed, and shop previews never buy pieces',async({page})=>{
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
  await expect(page.locator('.market-filters button')).toHaveCount(2);
  await expect(page.locator('.market select,.seasons')).toHaveCount(0);
  await expect(page.locator('.goods li')).toHaveCount(15);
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
  await expect(page.getByLabel('Dish name')).toBeHidden();
  await page.getByText('Search magnets',{exact:true}).click();
  await page.getByLabel('Dish name').fill('sOup');
  await page.getByLabel('Cooked on').fill('2026-12-10');
  await page.getByLabel('Cuisine').selectOption('thai');
  await page.getByRole('button',{name:'Search'}).click();
  await expect(page.getByText('Page 1 of 2 · 13 dishes')).toBeVisible();
  await page.getByText('Older →').click();
  await expect(page.locator('.photo-magnet')).toHaveCount(1);
  await expect(page.getByLabel('Cuisine')).toBeVisible();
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

test('mobile screens keep secondary details accessible on demand',async({page},info)=>{
  await page.setViewportSize({width:375,height:812});
  await login(page);
  await page.getByRole('button',{name:'Skip tour'}).click();
  for (const tab of ['pet','cook','fridge','shop']) {
    await page.goto('/?tab='+tab);
    await expect(page.locator('.bottom-tabs [aria-current]')).toBeVisible();
    await page.evaluate(()=>document.fonts.ready);
    if (tab==='shop') await expect(page.locator('.goods .cottage-sprite').first()).toBeVisible();
    await page.screenshot({path:info.outputPath(tab+'.png'),animations:'disabled'});
    if (tab==='cook') {
      await expect(page.getByLabel('Cooking notes').first()).toBeHidden();
      await expect(page.getByRole('button',{name:'Save to fridge'})).toBeInViewport();
      const recipe=page.locator('#recipes > article').first();
      await expect(recipe.locator('.tags')).toBeHidden();
      await recipe.getByText('View recipe').click();
      await expect(recipe.locator('.tags')).toBeVisible();
    }
    if (tab==='fridge') {
      await expect(page.locator('.journal-filter')).toBeHidden();
      await page.getByText('Search magnets').click();
      await expect(page.getByLabel('Cooked on')).toBeVisible();
    }
    if (tab==='shop') {
      await page.getByRole('button',{name:/Daisy rug.*5 pts/}).click();
      const dialog=page.getByRole('dialog');
      await expect(dialog.locator('.slot-note')).toBeVisible();
      await dialog.getByText('About this piece').click();
      await expect(dialog.locator('details p')).toBeVisible();
    }
  }
});

test('all tabs fit phones, tablets and desktop with a long recipe title',async({page})=>{
  await login(page);
  await api.db.admin.query("update recipes set title=repeat('Z',120) where recommended_week is not null");
  for (const tab of ['pet','shop','cook','fridge']) {
    await page.goto('/?tab='+tab);
    await expect(page.locator('.bottom-tabs [aria-current]')).toBeVisible();
    if (tab==='cook') await page.getByText('Browse all recipes').click();
    const fonts = await page.evaluate(async () => {
      await document.fonts.ready;
      const elements = document.querySelectorAll('.brand,h1,h2,h3,button,label,input,select,textarea,p,summary,strong,.bottom-tabs a');
      return {
        loaded: [...document.fonts].some(face => face.family.includes('Nunito') && face.status === 'loaded'),
        exceptions: [...elements].filter(el => !getComputedStyle(el).fontFamily.includes('Nunito')).map(el => el.tagName),
      };
    });
    expect(fonts, tab).toEqual({ loaded: true, exceptions: [] });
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
  await expect(page.locator('.goods li')).toHaveCount(15);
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

// Compare the upper part of each rendered room at a common resolution.
// This excludes the pet and most furniture and ignores native pixel density.
async function architecture(page, png) {
  return page.evaluate(async encoded=>{
    const img=new Image();
    img.src='data:image/png;base64,'+encoded;
    await img.decode();
    const canvas=document.createElement('canvas');
    canvas.width=64;
    canvas.height=20;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(img,0,0,img.width,img.height*.4,0,0,64,20);
    return Array.from(ctx.getImageData(0,0,64,20).data);
  },png.toString('base64'));
}

for (const furnished of [false,true]) {
  test('room portraits '+(furnished?'furnished':'empty'), async({page},info)=>{
    test.setTimeout(120000);
    await page.emulateMedia({reducedMotion:'reduce'});
    const {admin}=api.db;
    const {id}=api.user;
    const kind=furnished?'furnished':'empty';
    const sizes=[['desktop',1366,960],['tablet',820,1080],['mobile',375,812]];
    const names=['Starter nook','Cozy cottage','Expanded cottage','Dream kitchen','Countryside home'];
    const thresholds=[0,3,15,30,60];
    const buyer=await api.db.connect();
    await buyer.query('set role authenticated');
    await buyer.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
    const prefix=id+'/dishes/stage-';
    await admin.query(`insert into storage.objects(bucket_id,name)
      select 'player-photos',$1||i from generate_series(1,60) i`,[prefix]);
    // Repeated custom dishes fund a full collection without unlocking room two.
    if(furnished){
      await admin.query(`insert into check_ins(user_id,recipe_title,photo_path,cooked_on)
        select $1,'Meal 1','repeat-'||i,current_date from generate_series(1,20) i`,[id]);
      for(const [piece,color] of Object.entries({chair:'rose',lamp:'sage',tree:'blue',table:'rose',rug:'blue',shelf:'cream',bed:'sage'})){
        const result=await buyer.query("select style_furniture($1,'buy',$2) as status",[piece,color]);
        expect(result.rows[0].status).toBe('bought');
      }
    }
    await login(page);
    // Hold exposure constant across machines and times of day. Lighting is tested separately.
    await page.getByLabel('Room light').selectOption('day');
    let start=furnished?2:1;
    const scene=page.locator('.room-frame .cottage-scene');
    const signature=target=>target.evaluate(el=>[el.dataset.room,el.querySelector('.room-decor img').getAttribute('src'),
      ...Array.from(el.querySelectorAll('.furnishing,.room-reader'),v=>[v.style.cssText,v.querySelector('[data-variant]')?.dataset.variant])]);
    const backgrounds=new Map();
    for(const [i,n] of thresholds.entries()){
      if(n){
        // Stage two is awarded by the dish RPC. Direct inserts skip that step.
        for(;start<n;start++){
          const result=await buyer.query("select record_cooking(null,$1,$2,'','{}','{}','','') as receipt",['Meal '+start,prefix+start]);
          expect(result.rows[0].receipt.expanded).toBe(false);
        }
        const form=await prepare(page,'Meal '+start++);
        await form.getByRole('button',{name:'Save to fridge'}).click();
        const reward=page.getByRole('dialog');
        await expect(reward).toContainText(names[i]);
        await expect(reward.locator('.room-reveal [data-room="'+i+'"]')).toBeVisible();
        await expect(reward.locator('.room-reveal [data-room="'+(i+1)+'"]')).toBeVisible();
        await expect(reward.locator('.room-reveal figure').last()).toHaveCSS('animation-name','none');
        if(furnished) await expect(reward.locator('.room-reveal canvas:visible')).toHaveCount(14);
        await reward.screenshot({path:info.outputPath('upgrade-'+kind+'-'+(i+1)+'.png')});
        await reward.getByText('Return to my pet').click();
        await expect(page.locator('.point-line')).toContainText(((n+(furnished?19:0))*5-(furnished?80:0))+' pts');

      }
      const stored=(await admin.query('select room_level from pets where user_id=$1',[id])).rows[0].room_level;
      expect(stored).toBe(i+1);
      await expect(scene).toHaveAttribute('data-room',String(stored));
      await expect(scene).toHaveAttribute('data-light','day');
      await expect(page.locator('.home-rank strong')).toHaveText(names[i]);
      await expect(scene.locator('.furnishing')).toHaveCount(furnished?7:0);
      if(furnished) await expect(scene.locator('[data-variant] canvas:visible')).toHaveCount(7);
      const layout=await signature(scene);

      if(i<4){
        await page.getByText('Preview future rooms').click();
        await expect(page.locator('.future-room .cottage-scene')).toHaveAttribute('data-room',String(stored+1));
        await expect(page.locator('.future-room')).toContainText(names[i+1]);
        await page.getByText('Preview future rooms').click();
      }
      for(const [device,width,height] of sizes){
        await page.setViewportSize({width,height});
        await page.mouse.move(0,0);
        await scene.evaluate(el=>Promise.all([...el.querySelectorAll('img')].map(img=>img.decode())));
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
        const collisions=await scene.evaluate(el=>{
          const box=el.getBoundingClientRect();
          const slots=[...el.querySelectorAll('.furnishing,.room-reader')].map(node=>{
            const {x,y,width,height}=node.getBoundingClientRect();
            const rug=node.classList.contains('piece-rug');
            return {name:node.className,rug,x,w:width,y:y+(rug?height*.27:0),h:height*(rug ? .46 : 1)};
          });
          return slots.filter((a,k)=>a.x<box.x-1||a.x+a.w>box.right+1||a.y+a.h>box.bottom+1||
            slots.slice(k+1).some(b=>!(a.rug&&b.name==='room-reader') &&
              Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>1 &&
              Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>1)).map(s=>s.name);
        });
        expect(collisions).toEqual([]);
        const png=await scene.screenshot({path:info.outputPath(device+'-'+kind+'-'+stored+'.png'),animations:'disabled'});
        const pixels=await architecture(page,png);
        const earlier=backgrounds.get(device) ?? [];
        for(const other of earlier){
          const changed=pixels.filter((v,k)=>Math.abs(v-other[k])>28).length;
          expect(changed/pixels.length).toBeGreaterThan(.12);
        }
        earlier.push(pixels);
        backgrounds.set(device,earlier);
      }
      await page.goto('/?tab=shop');
      await page.getByRole('button',{name:/Daisy rug/}).click();
      if(!furnished) await page.getByText('Preview without item').click();
      const preview=page.getByRole('dialog').locator('.cottage-scene');
      expect(await signature(preview)).toEqual(layout);
      if(furnished) await expect(preview.locator('canvas:visible')).toHaveCount(7);
      await preview.screenshot({path:info.outputPath('shop-'+kind+'-'+stored+'.png')});
    }

    await page.goto('/account');
    await page.getByRole('button',{name:'Sign out'}).click();
    await expect(page.getByRole('link',{name:'Sign in',exact:true})).toBeVisible();
    await login(page);
    await page.reload();
    await expect(scene).toHaveAttribute('data-room','5');
    await expect(scene.locator('.furnishing')).toHaveCount(furnished?7:0);
    if(furnished) await expect(scene.locator('.piece-chair [data-variant=rose] canvas')).toBeVisible();
    expect((await page.goto('/room-preview')).status()).toBe(404);
  });
}

test('unified shop preview, swap and restore a colored chair on mobile',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await api.db.admin.query(`insert into check_ins(user_id,recipe_title,photo_path,cooked_on)
    select $1,'Tea','tea-'||i,current_date from generate_series(1,6) i`,[api.user.id]);
  await login(page);
  const button=name=>page.getByRole('button',{name});
  await page.goto('/?tab=shop');
  await expect(page.locator('.goods li')).toHaveCount(15);
  await expect(button('New arrivals')).toHaveCount(0);
  await page.evaluate(()=>new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(true);
    image.onerror=reject;
    image.src='/cottage/collection.webp';
  }));
  await page.setViewportSize({width:1366,height:1900});
  await page.locator('.market').screenshot({path:info.outputPath('shop.png')});
  await page.setViewportSize({width:375,height:812});
  await button('All items').click();
  await button(/Moss armchair/).click();
  await button('Strawberry pink').click();
  await button('Buy for 15 pts').click();
  await expect(button('Manage Moss armchair')).toBeVisible();
  await page.goto('/?tab=shop');
  await button(/Rocking chair/).click();
  const dialog=page.getByRole('dialog');
  await expect(dialog).toContainText('put Moss armchair in storage');
  await expect(dialog.locator('.piece-chair')).toHaveCount(0);
  await button('Preview without item').click();
  await expect(dialog.locator('.piece-chair [data-variant=rose]')).toBeVisible();
  await button('Blueberry blue').click();
  await expect(dialog.locator('.piece-rocker canvas')).toBeVisible();
  await dialog.screenshot({path:info.outputPath('swap.png')});
  await button('Buy for 15 pts').click();
  await expect(page.locator('.room-frame .piece-rocker [data-variant=blue]')).toBeVisible();
  await expect(page.locator('.point-line')).toContainText('0 pts');
  await page.goto('/?tab=shop');
  await button(/My furniture/).click();
  await button(/Moss armchair.*In storage/).click();
  await button('Place in room').click();
  await expect(page.locator('.room-frame .piece-chair [data-variant=rose]')).toBeVisible();
  await page.reload();
  await expect(page.locator('.room-frame .piece-rocker')).toHaveCount(0);
  await expect(page.locator('.point-line')).toContainText('0 pts');
});

test('layered outfit, manual activities and light persist without extra rewards',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await api.db.admin.query(`insert into check_ins(user_id,recipe_title,photo_path,cooked_on)
    select $1,'Meal '||i,'wardrobe-'||i,current_date from generate_series(1,60) i`,[api.user.id]);
  const c=await api.db.connect();
  await c.query('set role authenticated');
  await c.query("select set_config('request.jwt.claim.sub',$1,false)",[api.user.id]);
  for (const id of ['chair','lamp','bed','sunflowers','table','aquarium','rug'])
    await c.query("select furnish_pet($1,'buy')",[id]);
  await login(page);
  const button=name=>page.getByRole('button',{name});
  const scene=page.locator('.room-frame .cottage-scene');
  await page.getByText('Customize pet',{exact:true}).click();
  await expect(page.locator('.wardrobe legend')).toContainText('18 of 18');
  await page.getByRole('radio',{name:/Strawberry cap/}).check();
  for(const [tab,item] of [['Eyewear',/Round glasses/],['Clothing',/Chef apron/],['Neckwear',/Velvet bow tie/]]){
    await button(tab).click();
    await page.getByRole('radio',{name:item}).check();
  }
  await button('Save name and outfit').click();
  const pet=scene.locator('.mochi');
  await expect(pet).toHaveAttribute('data-item','glasses apron strawberry bowtie');
  await page.setViewportSize({width:1366,height:1200});
  await button(/Headwear/).click();
  await page.locator('.dressing-room').screenshot({path:info.outputPath('wardrobe.png')});
  await page.reload();
  await expect(pet).toHaveAttribute('data-item','glasses apron strawberry bowtie');
  await expect(page.getByLabel('Auto play')).toHaveCount(0);
  const lighting=page.getByLabel('Room light');
  const exposures=[];
  for(const mode of ['day','sunset','night']){
    await lighting.selectOption(mode);
    await expect(scene).toHaveAttribute('data-light',mode);
    const capture=await scene.screenshot({path:info.outputPath(mode+'.png'),animations:'disabled'});
    exposures.push(await architecture(page,capture));
  }
  const [day,sunset,night]=exposures;
  expect(day.filter((v,i)=>Math.abs(v-sunset[i])>10).length).toBeGreaterThan(day.length*.1);
  expect(day.filter((v,i)=>v-night[i]>30).length).toBeGreaterThan(day.length*.25);
  await page.reload();
  await expect(scene).toHaveAttribute('data-light','night');
  await lighting.selectOption('day');
  await page.setViewportSize({width:375,height:812});
  for(const id of ['read','rest','tea','water','cook','fish','garden','window']){
    await button(id==='read'?'Play together':'Next activity').click();
    await expect(scene).toHaveAttribute('data-activity',id);
    await scene.screenshot({path:info.outputPath(id+'.png')});
  }
  await button(/^Pet$/).click();
  await expect(pet).toHaveAttribute('data-mood','happy');
  await expect(scene).not.toHaveAttribute('data-activity',/./);
  await expect(page.locator('.point-line')).toContainText('205 pts');
  expect(await dishCount()).toBe(60);
  await page.getByText('Customize pet',{exact:true}).click();
  await button('Clear outfit').click();
  await button('Save name and outfit').click();
  await expect(pet).toHaveAttribute('data-item','');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('automatic activity returns home, pauses for naps and can be turned off',async({page})=>{
  await page.clock.install();
  await login(page);
  const scene=page.locator('.room-frame .cottage-scene');
  await expect(page.getByLabel('Auto play')).toBeChecked();
  await page.clock.fastForward(21000);
  await expect(scene).toHaveAttribute('data-activity','window');
  await page.clock.fastForward(11000);
  await expect(scene).not.toHaveAttribute('data-activity',/./);
  await page.getByRole('button',{name:'Nap'}).click();
  await page.clock.fastForward(31000);
  await expect(scene.locator('.mochi')).toHaveAttribute('data-mood','sleep');
  await page.getByLabel('Auto play').uncheck();
  await page.getByRole('button',{name:'Wake up'}).click();
  await page.clock.fastForward(35000);
  await expect(scene).not.toHaveAttribute('data-activity',/./);
});

test('recipe book opens without weekly picks and combines all three filters',async({page})=>{
  await api.db.admin.query('update recipes set recommended_week=null');
  await login(page);
  await page.goto('/?tab=cook');
  const book=page.locator('#browse');
  await expect(book.locator('article').first()).toBeVisible();
  await book.getByRole('combobox',{name:'Cuisine',exact:true}).selectOption('Other');
  await book.getByRole('combobox',{name:'Meal',exact:true}).selectOption('Lunch');
  await book.getByRole('combobox',{name:'Preference',exact:true}).selectOption('Everyday');
  await book.getByRole('button',{name:'Filter recipes'}).click();
  await expect(book.locator('article')).toHaveCount(1);
  await expect(book.locator('h3')).toHaveText('Vietnamese rice noodle salad');
  await book.getByText('View recipe').click();
  await expect(book.locator('.tags')).toContainText('Vietnamese');
  await expect(book.locator('.directions li')).toHaveCount(3);
});
