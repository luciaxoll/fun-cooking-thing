// Thresholds use saved meals, never the balance after furniture purchases.
export const levels = [
  { needed:0, title:'Kitchen Beginner' },
  { needed:5, title:'Home Cook' },
  { needed:15, title:'Kitchen Explorer' },
  { needed:30, title:'Confident Cook' },
  { needed:50, title:'Little Chef' },
  { needed:100, title:'Master Chef' }
];

export function milestone(steps, count) {
  const index = steps.findLastIndex(step => step.needed <= count);
  return { current:steps[index], next:steps[index+1], number:index+1 };
}

export const goals = {
  first:['First bite','Save your first dish','🍳'],
  five:['Menu maker','Cook 5 different dishes','🥗'],
  ten:['Full table','Cook 10 different dishes','🍱'],
  breakfast:['Early bird','Make breakfast','🥞'],
  dinner:['Supper club','Make a homemade dinner','🍲'],
  world:['World kitchen','Explore 5 cuisines','🌏'],
  rhythm:['Kitchen rhythm','Cook on 3 days in one week','📅'],
  furnish:['Moving in','Buy your first furnishing','🪑'],
  collection:['Home sweet home','Own the 7 original pieces, including stored ones','🏡'],
  fifty:['Golden whisk','Save 50 dishes','🏆'],
  trio:['Cook three dishes','Repeats count too.','🍽️'],
  explore:['Try a new cuisine','Log a cuisine for the first time.','🥟'],
  morning:['Make breakfast','Use a breakfast recipe or tag a custom dish.','🌤️'],
  pick:['Cook a recommendation','Choose a recipe from the weekly picks.','📖'],
  taste:['Use a new ingredient','Add a new ingredient line to a dish.','🌿']
};

// Intl.formatRange uses different spaces around the dash in Node and Safari.
const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export function weekLabel(monday) {
  const start = new Date(monday+'T00:00:00Z');
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate()+6);
  const startMonth = months[start.getUTCMonth()];
  const endMonth = months[end.getUTCMonth()];
  const prefix = startMonth === endMonth ? '' : endMonth + ' ';
  return `${startMonth} ${start.getUTCDate()} – ${prefix}${end.getUTCDate()}`;
}
