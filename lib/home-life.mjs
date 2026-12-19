// Only placed pieces count. Built-in features stay available after expansion.
export function activities(stage,owned={}) {
  const list=[];
  const add=(id,line,slot,mood='idle')=>list.push({id,line,slot,mood});
  if(owned.chair || owned.rocker || owned.shelf || stage>=3)
    add('read','Just one more chapter…',owned.chair || owned.rocker?'chair':null);
  if(owned.bed || owned.cushion) add('rest','Five more minutes…','bed','sleep');
  if(owned.table) add('tea','Tea tastes better together.','table');
  if(owned.tree || owned.sunflowers) add('water','A little drink for the leaves.','tree');
  if(stage>=4 || owned.baking) add('cook','Stir, taste, repeat!',owned.baking?'table':'stove');
  if(owned.record) add('music','This is my favorite song!',null,'happy');
  if(owned.aquarium) add('fish','I counted three goldfish!','shelf');
  if(stage>=5) add('garden','The garden is blooming.','garden');
  add('window','Watching the clouds drift by.','window');
  return list;
}

export function activityPosition(layout,activity) {
  const {pet,pieces,spots}=layout;
  const goal=activity?.slot;
  if(!goal) return pet;
  if(spots[goal]) return spots[goal];
  const [x,y,w]=pieces[goal];
  if(goal==='bed'||goal==='chair') return [x,y-w*.13,w*.72];
  if(goal==='table') return [x,y-w*.75,w*.9];
  return [x+(x>50?-1:1)*w*.88,y,w*.96];
}

export function daylight(hour) {
  return hour>=6 && hour<17?'day':hour>=17 && hour<20?'sunset':'night';
}
