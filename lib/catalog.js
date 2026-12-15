export const filters = {
  meals: ['Breakfast', 'Lunch', 'Dinner'],
  cuisines: ['Chinese', 'American', 'French', 'Korean', 'Japanese', 'Thai', 'Italian', 'Mexican', 'Indian', 'Greek', 'Other'],
  goals: ['Weight loss', 'Muscle gain', 'Everyday', 'Comfort food']
};

export const labels = { meals: 'Meal', cuisines: 'Cuisine', goals: 'Preference' };
export const recipeQuery = 'id,title,summary,ingredients,steps,servings,calories,protein,meals,cuisines,other_cuisine,goals,source_url,source_credit,source_notes,published,reward,recommended_week';

export function lines(value) {
  return String(value ?? '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}
