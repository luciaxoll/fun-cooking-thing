import Link from 'next/link';
import { filters, labels } from '../lib/catalog';
import DishUploadForm from './DishUploadForm';
import Favorite from './Favorite';
import { DishArt } from './Illustrations';

function Recipe({ recipe, userId, buddy }) {
  const completed = recipe.recommended_week && recipe.check_ins?.length > 0;
  const tags = [...recipe.meals, ...recipe.cuisines.map(cuisine => cuisine === 'Other' ? recipe.other_cuisine || 'Other' : cuisine), ...recipe.goals];
  const nutrition = [
    recipe.servings + (recipe.servings === 1 ? ' serving' : ' servings'),
    recipe.calories == null ? null : recipe.calories + ' kcal per serving',
    recipe.protein == null ? null : recipe.protein + ' g protein per serving'
  ].filter(Boolean);
  const details = [recipe.difficulty,recipe.prep_minutes!=null && recipe.prep_minutes+' min prep',
    recipe.cook_minutes===0 ? 'No cooking' : recipe.cook_minutes && recipe.cook_minutes+' min cook'].filter(Boolean);
  return <article className="recipe">
    <div className="recipe-title">
      <DishArt kind={recipe.illustration}/>
      <div>
        <h3>{recipe.title}</h3>
        {details.length>0 && <small>{details.join(' · ')}</small>}
        {completed && <small>✓ Checked in</small>}
      </div>
      {userId && recipe.recipe_favorites && <Favorite userId={userId} id={recipe.id} title={recipe.title} liked={recipe.recipe_favorites.length>0}/>}
    </div>
    {recipe.summary && <p>{recipe.summary}</p>}
    <ul className="tags">{tags.map((tag,i) => <li key={i}>{tag}</li>)}</ul>
    <details>
      <summary>View recipe</summary>
      <p className="muted">{nutrition.join(' · ')}</p>
      <h4>Ingredients</h4>
      <ul className="ingredients">{recipe.ingredients.map((line,i)=><li key={i}><label><input type="checkbox"/>{line}</label></li>)}</ul>
      <h4>Steps</h4>
      <ol className="directions">{recipe.steps.map((line,i)=><li key={i}>{line}</li>)}</ol>
      {recipe.source_url ? <a href={recipe.source_url} rel="noreferrer">Recipe source{recipe.source_credit && ' · ' + recipe.source_credit}</a> : recipe.source_credit && <p>{recipe.source_credit}</p>}
      {completed ? <p>You’ve already checked in this recommendation. You can still cook it and upload your own version.</p>
      : userId ? <DishUploadForm buddy={buddy} recipe={{ id:recipe.id, title:recipe.title }} /> : <p><Link href="/account">Sign in to log this dish</Link></p>}
    </details>
  </article>;
}

function PageLinks({library,weekly=false}) {
  const {page,picks,term,saved,selected}=library;
  const index=weekly?picks:page;
  const {more}=weekly?library.weekly:library.catalog;
  function href(n) {
    const query=new URLSearchParams({tab:'cook',...selected,recipe:term,page,picks});
    if (saved) query.set('saved','1');
    query.set(weekly?'picks':'page',n);
    return '/?'+query+(weekly?'#recipes':'#browse');
  }
  return (index>1 || more) && <nav className="pager" aria-label={weekly?'Weekly pages':'Recipe pages'}>
    {index>1 && <Link href={href(index-1)}>← Previous</Link>}
    <span>Page {index}</span>
    {more && <Link href={href(index+1)}>Next →</Link>}
  </nav>;
}

export default function Recipes({library,userId,buddy}) {
  const {weekly,catalog,term,selected,saved,page}=library;
  const render=recipe=><Recipe key={recipe.id} recipe={recipe} userId={userId} buddy={buddy}/>;
  return <aside id="recipes" className="card" aria-labelledby="recipes-heading">
    <h2 id="recipes-heading">This week’s recommendations</h2>
    <p className="muted">Check in each recommended recipe once to earn 5 points.</p>
    {weekly.error ? <p role="alert">Could not load weekly recommendations.</p> :
      weekly.data?.length ? weekly.data.map(render) : <p className="empty">No picks here. Explore the recipe book below.</p>}
    <PageLinks library={library} weekly/>
    <details id="browse" open={Boolean(term || saved || library.browse || page>1 || Object.values(selected).some(Boolean))}>
      <summary>Browse all recipes</summary>
      <form method="get" action="/#browse" className="filter" key={JSON.stringify([term,saved,selected])}>
        <input type="hidden" name="tab" value="cook"/>
        <label className="recipe-search">Recipe name<input type="search" name="recipe" defaultValue={term} maxLength={120} placeholder="Search the recipe book"/></label>
        {Object.entries(filters).map(([kind, options]) => <label key={kind}>{labels[kind]}
          <select name={kind} defaultValue={selected[kind]}>
            <option value="">Any</option>
            {options.map(option => <option key={option}>{option}</option>)}
          </select>
        </label>)}
        <div className="row recipe-search">
          {userId && !catalog.legacy && <label className="checkbox"><input type="checkbox" name="saved" value="1" defaultChecked={saved}/> Favorites only</label>}
          <button>Filter recipes</button>
          <Link href="/?tab=cook&goals=&page=1#browse">Clear</Link>
        </div>
      </form>
      {catalog.legacy && userId && <p>Favorites need the recipe library database update.</p>}
      {catalog.error ? <p role="alert">Could not load recipes. Refresh to retry.</p> :
        catalog.data?.length ? catalog.data.map(render) : <p className="empty">{saved?'No favorites match. Tap a heart to save a recipe.':'No matches. Try a different name or clear the filters.'}</p>}
      <PageLinks library={library}/>
    </details>
  </aside>;
}
