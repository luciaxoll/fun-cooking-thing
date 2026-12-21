<h1 align="center">Little Kitchen</h1>

<p align="center">
  <strong>Cook something you love. Give a capybara a place to call home.</strong>
</p>

<p align="center">
  <a href="#try-it-locally">Try it locally</a> ·
  <a href="#your-first-dish">Take the tour</a> ·
  <a href="docs/development.md">Developer guide</a>
</p>

<p align="center">
  <img src="docs/screenshots/garden.jpg" width="820" alt="Mochi in a strawberry cap on a daisy rug, surrounded by sunflowers, a tea table and a sunlit garden kitchen">
</p>

Little Kitchen is a cooking journal with a tiny roommate named **Mochi**. Take a photo of dinner and pin it to your fridge. That first meal earns **5 points**. Will you spend them on a daisy rug or a mushroom lamp?

## Your first dish

| 1 · Cook | 2 · Pin | 3 · Decorate |
|:---:|:---:|:---:|
| [![Add a dish from a photo or open the recipe for banana cinnamon oats](docs/screenshots/cook.jpg)](docs/screenshots/cook.jpg) | [![Mint fridge with four illustrated magnets for saved dishes](docs/screenshots/fridge.jpg)](docs/screenshots/fridge.jpg) | [![Furniture shop showing the daisy rug and mushroom lamp for five points each](docs/screenshots/shop.jpg)](docs/screenshots/shop.jpg) |
| Pick from **50 recipes** or make your own. | Tap a magnet to revisit your photo, recipe and notes. | Preview a piece in your room before spending points. |

<sub>These screenshots use a demo account. The fridge shows sample illustrations in place of personal photos.</sub>

## From an attic nook to a garden cottage

<p align="center">
  <img src="docs/screenshots/nook.jpg" width="46%" alt="Mochi in the starting attic nook beneath a round window">
  <img src="docs/screenshots/night.jpg" width="52%" alt="Mochi snoozing in the expanded cottage by the glow of a mushroom lamp and aquarium">
</p>

Save **three different dishes** to unlock your first expansion. A bowl of oats, a cucumber salad and your own tomato stir-fry will do it. Keep experimenting to discover all five rooms.

Love making the same breakfast every morning? Custom repeats still earn points and unlock accessories. There’s no daily limit or penalty for taking a break.

## What will Mochi wear today?

<p align="center">
  <img src="docs/screenshots/wardrobe.jpg" width="780" alt="A 3D preview of Mochi wearing a strawberry cap, bow tie and apron beside the headwear picker">
</p>

Mix and match **18 accessories** across four slots. Pair a chef hat with an apron, then swap the hat for a flower crown when you head outside. Add a tea table to share a cup with Mochi, or place an aquarium and watch the goldfish together.

## Try it locally

With **Node.js 22 or newer** and Git installed, run these commands to meet Mochi without an account.

```sh
git clone https://github.com/luciaxoll/fun-cooking-thing.git
cd fun-cooking-thing
npm ci
npm run dev
```

Open [Little Kitchen](http://localhost:3000) and tap Mochi to say hello. Visit the [room preview](http://localhost:3000/room-preview) to explore all five rooms and try furniture colors.

**Ready to save your first dish?** [Connect Supabase](docs/development.md#set-up-supabase) to enable accounts, the recipe book, private photos and saved progress.

---

Built with Next.js, React Three Fiber and Supabase. [Development and testing](docs/development.md) · [Recipe review](docs/recipe-review.md) · [Recipe updates](docs/recipe-corrections.md)
