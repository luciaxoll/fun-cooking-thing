// Loopback-only stand-ins for Auth, Storage and the subset of PostgREST used
// by these journeys. All writes, balances and permissions use real migrations.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { startDatabase } from '../database.mjs';

export async function platform() {
  const db = await startDatabase(55533);
  const player = await db.connect();
  const user = {id:randomUUID(),email:'cook@example.test',aud:'authenticated',user_metadata:{},app_metadata:{}};
  const session = {user, access_token:randomUUID(), refresh_token:randomUUID(), expires_in:3600,token_type:'bearer'};
  await db.admin.query('insert into auth.users(id) values ($1)',[user.id]);
  await db.admin.query("update recipes set recommended_week=date_trunc('week',now() at time zone 'UTC')::date where title='Banana cinnamon oats'");
  await player.query('set role authenticated');
  await player.query("select set_config('request.jwt.claim.sub',$1,false)",[user.id]);
  let queue = Promise.resolve();
  function rows(sql, ...args) {
    const result = queue.then(() => player.query(sql,args));
    queue = result.catch(() => {});
    return result.then(r => r.rows);
  }
  const fixture = { db, user, failNextSave:false, delay:0 };
  const files = new Map();
  let registered = false;
  const server = createServer(async (req,res) => {
    const {pathname:path,searchParams:q} = new URL(req.url, 'http://127.0.0.1');
    const send = (value,status=200) => {
      res.writeHead(status,{'Content-Type':'application/json'});
      res.end(JSON.stringify(value));
    };
    try {
      const chunks=[];
      for await (const chunk of req) chunks.push(chunk);
      const bytes=Buffer.concat(chunks);
      const body=bytes.length && req.headers['content-type']?.includes('json') ? JSON.parse(bytes) : {};
      if (path === '/auth/v1/signup') {
        registered = body.email === user.email;
        return send(user);
      }
      if (path === '/auth/v1/token') {
        if (q.get('grant_type') === 'pkce') {
          return registered && body.auth_code === 'local-confirm' && body.code_verifier ? send(session) : send({message:'Invalid code'},400);
        }
        return body.email === user.email && body.password === 'test-kitchen' ? send(session) : send({message:'Invalid login'},400);
      }
      if (path.startsWith('/storage/v1/object/sign/player-photos/')) {
        const image=files.get(path.split('/player-photos/')[1]);
        res.writeHead(image ? 200 : 404, {'Content-Type':'image/png'});
        return res.end(image);
      }
      if (req.headers.authorization !== 'Bearer '+session.access_token) {
        if (path === '/rest/v1/recipes') return send([]);
        return send({message:'Sign in required'},401);
      }
      if (path === '/auth/v1/user') return send(user);
      if (path === '/auth/v1/logout') return send({});
      if (path.startsWith('/storage/v1/object/authenticated/player-photos/') ||
          (req.method === 'GET' && path.startsWith('/storage/v1/object/player-photos/'))) {
        const image=files.get(path.split('/player-photos/')[1]);
        res.writeHead(image ? 200 : 404, {'Content-Type':'image/png'});
        return res.end(image);
      }
      if (path.startsWith('/storage/v1/object/player-photos/')) {
        const name = path.split('/player-photos/')[1];
        const inserted = await rows("insert into storage.objects(bucket_id,name) values ('player-photos',$1) on conflict do nothing returning id",name);
        if (!inserted.length) return send({statusCode:'409',error:'Duplicate',message:'Already exists'},409);
        files.set(name,bytes);
        return send({Key:name,Id:inserted[0].id});
      }
      if (path === '/storage/v1/object/sign/player-photos') {
        return send(body.paths.map(p=>({path:p,signedURL:'/object/sign/player-photos/'+p})));
      }
      if (path === '/storage/v1/object/player-photos' && req.method === 'DELETE') {
        const removed = await rows("delete from storage.objects where name=any($1) returning name",body.prefixes);
        for (const {name} of removed) files.delete(name);
        return send(removed);
      }
      if (path === '/storage/v1/object/list/player-photos') {
        return send(await rows("select id,split_part(name,'/',3) as name from storage.objects order by created_at desc limit $1 offset $2",body.limit,body.offset || 0));
      }
      if (path === '/rest/v1/profiles') return send((await rows('select * from profiles'))[0]);
      if (path === '/rest/v1/pets') return send((await rows('select * from pets'))[0]);
      if (path === '/rest/v1/pet_assets') return send(await rows('select * from pet_assets'));
      if (path === '/rest/v1/recipes') {
        const fields=q.get('select');
        if (fixture.legacy && fields.includes('illustration')) return send({code:'42703'},400);
        const result=await rows(`select id,title,summary,ingredients,steps,servings,meals,cuisines,other_cuisine,goals,
          illustration,prep_minutes,cook_minutes,difficulty,to_char(recommended_week,'YYYY-MM-DD') recommended_week,
          (select coalesce(json_agg(json_build_object('recipe_id',recipe_id)),'[]') from recipe_favorites f where f.recipe_id=r.id) recipe_favorites,
          (select coalesce(json_agg(json_build_object('id',c.id)),'[]') from check_ins c where c.recipe_id=r.id) check_ins
          from recipes r where published and title ilike $1 order by title,id`,q.get('title')?.slice(6) || '%');
        const offset=Number(q.get('offset')||0);
        const hits=result.filter(r=>(!q.has('recommended_week') || q.get('recommended_week')==='eq.'+r.recommended_week)
          && (!fields.includes('!inner') || r.recipe_favorites.length)
          && ['meals','cuisines','goals'].every(k=>!q.has(k)||r[k].some(v=>q.get(k).includes(v))));
        return send(hits.slice(offset,offset+Number(q.get('limit')??1000)).map(r=>
          fields.includes('recipe_favorites')?r:{...r,recipe_favorites:undefined}));
      }
      if (path === '/rest/v1/check_ins') {
        if (fixture.legacy && q.get('select')?.includes('meal_tags')) return send({code:'42703',message:'Missing tags'},400);
        const entries=await rows("select *, to_char(cooked_on,'YYYY-MM-DD') as cooked_on from check_ins order by check_ins.cooked_on desc,created_at desc,id desc");
        const filter=q.get('photo_path');
        const list=entries.filter(e=>!filter||filter.includes(e.photo_path));
        const offset=Number(q.get('offset')||0);
        const selected=list.slice(offset,offset+Number(q.get('limit')??1000));
        return send(req.headers.accept?.includes('vnd.pgrst.object') ? selected[0] : selected);
      }
      const rpc=path.split('/rpc/')[1];
      if (fixture.legacy && ['record_cooking','cooking_progress','fridge_page'].includes(rpc)) {
        return send({code:'PGRST202',message:'Function missing'},404);
      }
      if (rpc === 'pending_dish_photos') return send(await rows('select * from pending_dish_photos($1)',body.after_file));
      const calls={
        reserve_dish_discard:['photo'],
        fridge_page:['term','day_filter','cuisine','hidden_only','page_number'],
        favorite_recipe:['recipe','liked'],set_magnets:['entries','mode'],
        is_owner:[],pet_shop:[],recipe_progress:[],cooking_progress:[],
        record_cooking:['target_recipe','title','photo','note','dish_ingredients','dish_steps','meal','cuisine'],
        pet_companion:[],dress_pet:['pet_name','outfit'],style_pet:['pet_name','accessory'],save_pet:['change','appearance','portrait'],
        style_furniture:['piece','operation','finish'],
        furnish_pet:['piece','operation'],record_check_in:['target_recipe','photo','note'],
        record_custom_dish:['title','photo','note','dish_ingredients','dish_steps']
      };
      if (Object.hasOwn(calls,rpc)) {
        if (rpc.startsWith('record_')) {
          if (fixture.delay) await new Promise(resolve=>setTimeout(resolve,fixture.delay));
          if (fixture.failNextSave) {
            fixture.failNextSave=false;
            return send({code:'TEST',message:'Try again'},400);
          }
        }
        const args = calls[rpc];
        const sql='select public.'+rpc+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as result';
        const result=(await rows(sql,...args.map(k=>body[k])))[0].result;
        if (rpc.startsWith('record_') && fixture.loseReceipt) {
          fixture.loseReceipt=false;
          return send({code:'TEST',message:'Response interrupted'},500);
        }
        return send(result);
      }
      send({message:'Unsupported local fixture route'},404);
    } catch (error) {
      console.error(path,error.message);
      send({message:'Fixture error'},500);
    }
  });
  server.listen(3411,'127.0.0.1');
  await once(server,'listening');
  fixture.stop=async()=>{ server.close(); server.closeAllConnections(); await db.stop(); };
  return fixture;
}
