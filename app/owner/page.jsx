import Link from 'next/link';
import { redirect } from 'next/navigation';
import { addAppearance, saveRecipe } from '../actions';
import { filters, labels, recipeQuery, recipeDetails, art, difficulties } from '../../lib/catalog';
import { configured, database } from '../../lib/supabase';

function RecipeEditor({ recipe, enhanced }) {
  return <form action={saveRecipe} className="stack">
    {recipe && <input type="hidden" name="id" value={recipe.id} />}
    <label>Title <input name="title" required maxLength={120} defaultValue={recipe?.title} /></label>
    <label>Recommend for week starting Monday (UTC) <input type="date" name="recommended_week" defaultValue={recipe?.recommended_week ?? ''} /></label>
    {enhanced && <fieldset>
      <legend>Recipe card</legend>
      <div className="row">
        <label>Illustration<select name="illustration" defaultValue={recipe?.illustration ?? 'pot'}>
          {Object.entries(art).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>Difficulty<select name="difficulty" defaultValue={recipe?.difficulty ?? ''}>
          <option value="">Unspecified</option>{difficulties.map(level=><option key={level}>{level}</option>)}
        </select></label>
        {['prep','cook'].map(kind=><label key={kind}>Estimated {kind} minutes
          <input type="number" min="0" max="1440" name={kind+'_minutes'} defaultValue={recipe?.[kind+'_minutes'] ?? ''}/>
        </label>)}
      </div>
    </fieldset>}
    <label>Description <textarea name="summary" defaultValue={recipe?.summary} /></label>
    <label>Ingredients, one per line <textarea name="ingredients" required defaultValue={recipe?.ingredients.join('\n')} /></label>
    <label>Steps, one per line <textarea name="steps" required defaultValue={recipe?.steps.join('\n')} /></label>
    <div className="row">
      <label>Servings <input type="number" min="1" max="100" name="servings" required defaultValue={recipe?.servings ?? 1} /></label>
      <label>Calories per serving <input type="number" min="0" max="10000" name="calories" defaultValue={recipe?.calories ?? ''} /></label>
      <label>Protein per serving (g) <input type="number" min="0" max="1000" step="0.1" name="protein" defaultValue={recipe?.protein ?? ''} /></label>
    </div>
    {Object.entries(filters).map(([kind, options]) => <fieldset key={kind}>
      <legend>{labels[kind]}</legend>
      <div className="row">{options.map(option => <label className="checkbox" key={option}>
        <input type="checkbox" name={kind} value={option} defaultChecked={recipe?.[kind].includes(option)} /> {option}
      </label>)}</div>
    </fieldset>)}
    <label>Other cuisine name <input name="other_cuisine" defaultValue={recipe?.other_cuisine} /></label>
    <label>Source URL <input type="url" name="source_url" placeholder="https://" defaultValue={recipe?.source_url ?? ''} /></label>
    <label>Source credit <input name="source_credit" defaultValue={recipe?.source_credit} /></label>
    <label>Source or license notes <textarea name="source_notes" defaultValue={recipe?.source_notes} /></label>
    <div className="row"><button className="secondary" name="mode" value="draft">Save as draft</button><button name="mode" value="publish">Publish</button></div>
  </form>;
}

export default async function Owner({ searchParams }) {
  if (!configured()) redirect('/');
  const client = await database();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/account');
  const { data: owner } = await client.rpc('is_owner');
  if (!owner) redirect('/');
  const { notice } = await searchParams;
  const result = await client.from('recipes').select(recipeQuery+recipeDetails).order('title');
  const enhanced = !['42703','PGRST204'].includes(result.error?.code);
  const { data: recipes, error } = enhanced ? result : await client.from('recipes').select(recipeQuery).order('title');
  return <main className="narrow">
    <Link href="/">← Little Kitchen</Link>
    <h1>Owner dashboard</h1>
    {notice && <p className="notice" role="status">{notice}</p>}
    {error && <p role="alert">Could not load the recipe catalog.</p>}
    <section className="card">
      <h2>Recipe catalog</h2>
      <p>Choose at least one meal, cuisine, and preference for each recipe.</p>
      <details><summary>Add a recipe</summary><RecipeEditor enhanced={enhanced} /></details>
      {(recipes ?? []).map(recipe => <details key={recipe.id}>
        <summary>{recipe.title} · {recipe.published ? 'Published' : 'Draft'}</summary>
        <details>
          <summary>Preview saved recipe</summary>
          <h3>{recipe.title}</h3>
          <p>{recipe.summary}</p>
          <p className="muted">{[...recipe.meals, ...recipe.cuisines, ...recipe.goals].join(' · ')}</p>
          <ul>{recipe.ingredients.map((line, index) => <li key={index}>{line}</li>)}</ul>
          <ol>{recipe.steps.map((line, index) => <li key={index}>{line}</li>)}</ol>
        </details>
        <RecipeEditor enhanced={enhanced} recipe={recipe} />
      </details>)}
    </section>
    <section className="card">
      <h2>Add a pet appearance</h2>
      <form action={addAppearance} className="stack">
        <label>Name <input name="name" maxLength={80} required /></label>
        <label>Public HTTPS GLB URL <input name="model_url" type="url" required /></label>
        <label>Idle animation clip <input name="idle_clip" placeholder="Idle" /></label>
        <button>Add appearance</button>
      </form>
    </section>
  </main>;
}
