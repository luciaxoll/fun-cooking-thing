-- Recipe review, 2026-12-21. Preserve IDs and all player references.
-- Only update published entries still matching the reviewed recipe fields.
-- A null patch value means keep the original field.
begin;
set local lock_timeout = '5s';
update public.recipes as r
set title = coalesce(p.new_title, r.title),
    summary = coalesce(p.new_summary, r.summary),
    prep_minutes = coalesce(p.prep, r.prep_minutes),
    cook_minutes = coalesce(p.cook, r.cook_minutes),
    ingredients = coalesce(p.new_ingredients, r.ingredients),
    steps = coalesce(p.new_steps, r.steps)
from (values
  -- Tomato and egg stir-fry
  ('00000000-0000-4000-8000-000000000101', '91480abf4c37aa0683439e74f020c764',
   null, null, null, null,
   null,
   array['Beat eggs with a pinch of salt. Heat oil in a nonstick pan over medium heat. Scramble until set, then transfer to a clean plate.', 'Cook the chopped tomato until soft and juicy. Fold in the eggs and finish with sliced scallions.']),
  -- Ginger chicken congee
  ('00000000-0000-4000-8000-000000000201', '82e4a03bb602200d2966ffae52660573',
   null, null, null, 20,
   null,
   array['Mash the rice with a little broth in a saucepan. Add ginger and the remaining broth, then bring to a boil.', 'Simmer for 12–15 minutes, stirring often, until the grains break down and the broth thickens. Add a splash of water if needed.', 'Stir in the chicken. Heat to 165°F (74°C) throughout and top with scallions.']),
  -- Scallion oil noodles
  ('00000000-0000-4000-8000-000000000202', '6ff153862d18c9c2e3da276c02a18706',
   null, null, null, 15,
   null,
   array['Cut the scallions into thin strips, keeping the whites separate. Start heating water for the noodles.', 'Cook the whites in oil over medium-low heat for 2 minutes. Add greens and cook until golden and fragrant, about 5–8 minutes. Lower the heat if they darken quickly.', 'Meanwhile, boil the noodles according to the package and drain. Take the scallion pan off the heat, stir in soy sauce and sugar, then toss with the noodles.']),
  -- Garlic tofu and edamame
  ('00000000-0000-4000-8000-000000000203', '7f64153d444d57aa6b9087ed4f4cd91c',
   null, 'Pan-browned tofu and edamame in a glossy garlic sauce.', null, null,
   null,
   null),
  -- Cottage cheese egg toast
  ('00000000-0000-4000-8000-000000000204', '4728c3d1fc59b35af1023c6b57314452',
   null, null, null, 6,
   array['2 eggs', '¼ cup cottage cheese', '1 slice whole wheat bread', '1 tsp butter', '1 tbsp chopped chives'],
   array['Toast the bread. Drain excess liquid from the cottage cheese and whisk it with the eggs.', 'Melt butter over medium-low heat. Add the egg mixture and gently fold until set with no runny egg.', 'Spoon onto toast and sprinkle with chives.']),
  -- Broccoli skillet mac and cheese
  ('00000000-0000-4000-8000-000000000207', 'c7da2ce75d8dc1d73252093e33c44a1a',
   'Broccoli mac and cheese', null, null, 18,
   null,
   array['Boil the macaroni according to the package. Add broccoli for the final 3 minutes. Drain both.', 'In the same pot, whisk cornstarch into cold milk. Bring to a gentle simmer over medium heat, stirring until thickened, about 2 minutes.', 'Remove from heat. Stir in cheddar a handful at a time until smooth. Add paprika and fold in the macaroni and broccoli.']),
  -- Herbed mushroom omelet
  ('00000000-0000-4000-8000-000000000209', 'cbf1fc1cbf85526b8eccfb8e562c774d',
   null, null, null, 10,
   null,
   array['Melt butter in a wide nonstick pan over medium heat. Cook the mushrooms in one layer until golden and the pan is nearly dry, about 5–7 minutes.', 'Beat eggs with parsley and salt. Reduce the heat to medium-low and pour over the mushrooms.', 'Draw the edges inward and tilt the pan to fill the gaps. When the eggs are fully set, fold in half.']),
  -- Provençal zucchini and white beans
  ('00000000-0000-4000-8000-000000000212', 'eeea173bfd7e88f5e7a024bf6c6f16d6',
   'Provençal-style zucchini and white beans', null, null, null,
   null,
   null),
  -- Scallion gyeran-jjim
  ('00000000-0000-4000-8000-000000000213', 'e663a63c30d0ba3afe54236fa73f76ec',
   null, null, null, 14,
   null,
   array['Bring water to a gentle simmer below a steamer rack. Whisk eggs with broth in a shallow heatproof bowl and add half the scallion.', 'Set the bowl on the rack and cover the pot. Steam gently for 10 minutes, then check the center. Continue until just set and 160°F (71°C) in the middle.', 'Carefully lift out the hot bowl. Finish with sesame oil and the remaining scallion.']),
  -- Gochujang chicken rice bowl
  ('00000000-0000-4000-8000-000000000215', '33fbe6ee6961423c02f2a2d39ed3305b',
   null, null, null, 10,
   null,
   array['Mix gochujang, honey and water. Slice the cooked chicken.', 'Soften cabbage in sesame oil for 3 minutes. Add chicken and sauce. Stir until glazed and the chicken reaches 165°F (74°C).', 'Serve over freshly cooked hot rice or rice reheated once to 165°F (74°C).']),
  -- Sesame beef bibimbap
  ('00000000-0000-4000-8000-000000000217', '9a81c2a0134389004da7890f5976b5a9',
   null, null, null, null,
   null,
   array['Slice carrot into thin strips and sauté in sesame oil for 4 minutes. Add garlic and spinach and cook until wilted.', 'Transfer to freshly cooked hot rice or rice reheated once to 165°F (74°C).', 'Slice the cooked beef and reheat with the water to 165°F (74°C). Add beef and gochujang to the bowl and mix.']),
  -- Salmon ochazuke
  ('00000000-0000-4000-8000-000000000218', '5f29a70aee6f03fb419ebb8ebd5785a1',
   null, null, null, 8,
   null,
   array['Use fresh hot rice and freshly cooked salmon, or reheat leftovers separately to 165°F (74°C). Reheat rice only once.', 'Steep the tea bag in hot water for 2 minutes, then remove it. Remove any bones from the salmon and flake it.', 'Top rice with salmon and shredded nori. Add soy sauce and pour tea around the rice just before eating.']),
  -- Mushroom curry udon
  ('00000000-0000-4000-8000-000000000221', 'b0f1195117252d84507ee02fb9dd3dd8',
   null, null, null, 18,
   null,
   array['Soften onion and mushrooms in oil for 5 minutes. Add water and simmer for 5 minutes.', 'Remove from heat. Chop the roux and stir it in until dissolved. Check the package since brands vary in strength.', 'Add precooked udon. Simmer gently, stirring until the noodles are hot and the sauce coats them, about 4 minutes. Thin with hot water as needed.']),
  -- Ginger cabbage and shrimp
  ('00000000-0000-4000-8000-000000000222', 'ea87c5b494b7070ab23371c447308716',
   null, null, null, null,
   null,
   array['Put cabbage, ginger and water in a skillet. Cover and steam for about 8 minutes until the stems are tender.', 'Add cooked shrimp, cover and heat just until the shrimp reach 165°F (74°C). Mix soy sauce with lemon juice and spoon over the dish.']),
  -- Garlic rice soup with chicken
  ('00000000-0000-4000-8000-000000000223', 'b9589d102f43b55a38e6515105ad0fe8',
   null, null, null, 18,
   null,
   array['Heat the broth in a saucepan. Meanwhile, fry sliced garlic in oil in a separate small pan over medium-low heat until golden. Lift the garlic onto a plate.', 'Add cooked rice to the hot broth. Simmer for 8 minutes until the grains soften but keep their shape.', 'Stir in chicken and fish sauce. Heat to 165°F (74°C) throughout. Top with fried garlic and cilantro.']),
  -- Chicken larb lettuce cups
  ('00000000-0000-4000-8000-000000000225', 'ef1d0409a7e712aa163bd30be76e7d68',
   null, null, 12, 8,
   null,
   array['Toast dry rice in a skillet over medium-low heat, shaking often, until evenly golden and fragrant, about 5–8 minutes. Cool on a plate before grinding finely.', 'While the rice cools, finely chop the cooked chicken. Toss with shallot, lime juice, fish sauce and mint.', 'Mix in the ground toasted rice just before spooning the filling into lettuce leaves.']),
  -- Thai basil tofu stir-fry
  ('00000000-0000-4000-8000-000000000226', '6d33af92581bd0ca013dd6a1a2f1108a',
   null, null, null, null,
   null,
   array['Pat tofu dry, crumble and fry in oil for 5 minutes.', 'Add garlic and chili and cook for 1 minute. Stir in soy sauce and sugar.', 'Stir in basil until wilted. Serve over fresh hot rice or rice reheated once to 165°F (74°C).']),
  -- Pumpkin red curry
  ('00000000-0000-4000-8000-000000000227', '7a3495c5b05c7d44400562600213e4dd',
   null, null, 12, 20,
   null,
   array['Peel and seed the pumpkin. Cut into ½-inch (1.25 cm) cubes and measure 1 cup.', 'Simmer curry paste with 2 tbsp coconut milk for 2 minutes. Add the remaining coconut milk, water, pumpkin and chickpeas.', 'Cover and simmer for 15–18 minutes, stirring occasionally, until a fork slides easily into the pumpkin. Remove from heat and add lime juice.']),
  -- Honey ricotta crostini
  ('00000000-0000-4000-8000-000000000228', '06af1f355db5deec0099b275415ea0df',
   null, 'Crisp toast with creamy ricotta, orange zest and honey.', null, null,
   null,
   null),
  -- Spinach ricotta frittata
  ('00000000-0000-4000-8000-000000000229', 'c10c06da275e4cc9a0656f9e74201a24',
   null, null, null, 16,
   null,
   array['Wilt spinach in a little oil in an 8-inch (20 cm) nonstick skillet. Transfer to a sieve and press out excess liquid with a spoon.', 'Whisk the eggs with ricotta and Parmesan. Add the remaining oil to the skillet, spread out the spinach and pour in the eggs.', 'Cover and cook on low. Check after 8 minutes, then every 2 minutes until the center is set and reaches 160°F (71°C).']),
  -- Lemon Parmesan orzo
  ('00000000-0000-4000-8000-000000000231', '430ce6ed84526a3e506cc8f69e22b4fc',
   null, null, null, null,
   null,
   array['Toast orzo in butter over medium heat for 2 minutes. Add 1¼ cups broth and bring to a gentle simmer.', 'Stir often. Start checking at the package cooking time. Add the remaining broth a spoonful at a time as needed until the orzo is tender with a little liquid left.', 'Remove from heat. Stir in Parmesan and lemon zest, then add lemon juice to taste.']),
  -- Chicken tinga tostadas
  ('00000000-0000-4000-8000-000000000234', '4609aadda2e7108e13d8369a90a7705d',
   null, null, null, 13,
   null,
   array['Warm oil in a skillet over medium heat. Soften onion for about 4 minutes.', 'Add tomato purée and chipotle. Simmer for 4–6 minutes until a spoon drawn across the pan leaves a trail.', 'Fold in the cooked chicken and stir until it reaches 165°F (74°C). Divide between tostadas and top with lettuce.']),
  -- Lemon peanut poha
  ('00000000-0000-4000-8000-000000000236', '20f0fb96fe60b46e3ed8bedcd4edf9bc',
   null, null, null, null,
   null,
   array['Briefly rinse the poha in a sieve. Drain and rest for 5 minutes while you dice the onion. A flake should crush easily between your fingers. If firm, sprinkle with water and rest again.', 'Heat oil over medium heat. Add mustard seeds, cover until the popping slows, then soften the onion.', 'Stir in turmeric and gently fold in the poha. Cover and cook on low for 3 minutes. Finish with peanuts and lemon juice.']),
  -- Paneer besan chilla
  ('00000000-0000-4000-8000-000000000237', '5369a7d48d39deac0b1c18b043c42c24',
   null, null, null, 14,
   null,
   array['Whisk chickpea flour, cumin and salt with enough of the water to make a smooth, pourable batter. Mix paneer with cilantro.', 'Heat half the oil in a nonstick skillet over medium heat. Spread half the batter thinly. Cook until the edges lift and the top looks dry, about 3 minutes.', 'Flip and cook until golden on both sides with no wet batter in the center. Fill with half the paneer mixture and fold. Repeat with the remaining oil, batter and filling.']),
  -- Spinach and dill rice
  ('00000000-0000-4000-8000-000000000243', 'f4995bbe4fbd415ef98442f42ed5d2b1',
   null, null, null, 30,
   null,
   array['Soften scallion in olive oil for 2 minutes. Add spinach and cook until wilted.', 'Stir in the rice and broth. Bring to a simmer, cover and cook on low for 18–22 minutes until tender and the broth is absorbed. If the rice is still firm and dry, add a splash of hot water and cover again.', 'Remove from heat and rest, covered, for 5 minutes. Fluff and fold in the dill and lemon juice.']),
  -- Turkish pepper and egg skillet
  ('00000000-0000-4000-8000-000000000244', 'eb2fd43a4c78f169e385e749d33d9725',
   null, null, null, 15,
   null,
   array['Dice the pepper and tomato. Cook the pepper in oil in a wide skillet over medium heat until softened, about 4 minutes.', 'Add tomato and chili flakes. Simmer until the juices form a thick sauce, about 5–8 minutes.', 'Reduce the heat. Stir in lightly beaten eggs and fold gently until fully set with no runny egg.']),
  -- Lebanese chicken tawook wrap
  ('00000000-0000-4000-8000-000000000246', '4667420e9ed386e7149e202c7a57042b',
   'Lebanese-style lemon garlic chicken wrap', null, null, 6,
   null,
   array['Stir the yogurt, half the garlic and all the lemon juice together.', 'Slice the cooked chicken. Warm the oil over medium heat, add paprika and remaining garlic and stir for 20 seconds. Add chicken and heat to 165°F (74°C).', 'Warm the pita, spread with yogurt sauce, then add chicken, lettuce and pickle. Roll tightly.'])
) as p(recipe_id, reviewed, new_title, new_summary, prep, cook, new_ingredients, new_steps)
where r.id = p.recipe_id::uuid and r.published
  and md5(jsonb_build_array(
    r.id,r.title,r.ingredients,r.steps,r.servings,r.prep_minutes,r.cook_minutes,
    r.cuisines,r.other_cuisine,r.meals,r.goals,r.summary,r.difficulty,r.illustration,
    r.recommended_week,r.published
  )::text) = p.reviewed
  and (p.new_title is null or not exists (
    select 1 from public.recipes other
    where other.id <> r.id and lower(btrim(other.title)) = lower(p.new_title)
  ));
commit;
