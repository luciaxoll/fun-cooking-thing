import { filters, recipeQuery, recipeDetails } from './catalog';
import { loadFridge } from './fridge.mjs';

export const pageSize = 12;
const text = (value,limit) => typeof value==='string' ? value.trim().slice(0,limit) : '';
const number = value => Math.max(1,Math.min(10000,parseInt(value,10)||1));

export function fridgeFilters(params) {
  const day = text(params.day,10);
  const valid = /^[1-9]\d{3}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day))
    && new Date(day).toISOString().startsWith(day);
  return { term:text(params.dish,120), day_filter:valid ? day : null, cuisine:text(params.cuisine,120),
    hidden_only:params.hidden==='1', page_number:number(params.journal) };
}

export async function journalPage(client,userId,options) {
  const {data,error} = await client.rpc('fridge_page',options);
  if (error?.code==='PGRST202') {
    const page = options.page_number;
    const legacy = await loadFridge(client,userId,(page-1)*pageSize,pageSize);
    return {...legacy,page,legacy:true};
  }
  if (error || !Array.isArray(data?.items)) return {error:true};
  return {...data, data:data.items};
}

export async function recipes(client,user,params,goal) {
  const selected = Object.fromEntries(Object.entries(filters).map(([key,values])=>{
    const value = params[key] ?? (key==='goals' ? goal : '');
    return [key,values.includes(value) ? value : ''];
  }));
  const term=text(params.recipe,120);
  const saved=Boolean(user && params.saved==='1');
  const page=number(params.page);
  const picks=number(params.picks);
  const monday = new Date();
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const week = monday.toISOString().slice(0,10);

  async function read(weekly,enhanced=true) {
    const index=weekly ? picks : page;
    const onlySaved=!weekly && saved;
    let fields=recipeQuery.replace('source_notes,','');
    if (enhanced) fields+=recipeDetails;
    if (user) {
      fields+=',check_ins(id)';
      if (enhanced) fields+=',recipe_favorites'+(onlySaved?'!inner':'')+'(recipe_id)';
    }
    const query=client.from('recipes').select(fields).eq('published',true).order('title').order('id');
    if (user) query.eq('check_ins.user_id',user.id).limit(1,{referencedTable:'check_ins'});
    if (weekly) query.eq('recommended_week',week);
    else {
      if (term) query.ilike('title','%'+term.replace(/[\\%_*]/g,'\\$&')+'%');
      for (const [key,value] of Object.entries(selected)) if(value) query.contains(key,[value]);
    }
    const result=await query.range((index-1)*6,index*6);
    if (enhanced && ['42703','PGRST200','PGRST204','PGRST205'].includes(result.error?.code)) {
      if (onlySaved) return {error:true,legacy:true};
      return read(weekly,false);
    }
    return {data:result.data?.slice(0,6),more:result.data?.length>6,error:result.error,legacy:!enhanced};
  }
  const [weekly,catalog]=await Promise.all([read(true),read(false)]);
  return {selected,term,saved,page,picks,weekly,catalog,browse:params.page!==undefined || params.recipe!==undefined};
}
