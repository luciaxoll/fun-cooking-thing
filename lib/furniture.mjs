const palettes = {
  cream: ['Vanilla cream', '#f6dfb1', '#c48b56'],
  rose: ['Strawberry pink', '#ed999d', '#ab5658'],
  sage: ['Matcha green', '#aabd81', '#61754b'],
  blue: ['Blueberry blue', '#90b4d8', '#605f97']
};

// IDs are scoped to the base piece. Omit the palette keys for fixed artwork.
function finishes(original, primary, accent, ...keys) {
  return [
    { id: 'original', name: 'Original', color: original },
    ...keys.map(id => {
      const [name, color, trim] = palettes[id];
      return { id, name, color, materials: { [primary]: color, [accent]: trim } };
    })
  ];
}

export function appearance(piece, id) {
  return piece.variants.find(v => v.id === id) ?? piece.variants[0];
}

// The sprite sheet is a three-by-three grid. Layouts live in rooms.mjs. Prices and ownership come from pet_shop().
export const originals = [
  { id: 'rug', category: 'Decor', name: 'Daisy rug', sprite: 1,
    description: 'Soft braids and a ring of daisies.',
    variants: finishes('#b7a660', 'weave', 'trim', 'rose', 'sage', 'blue') },
  { id: 'lamp', category: 'Decor', name: 'Mushroom lamp', sprite: 3,
    description: 'A warm glow under a spotted cap.',
    variants: finishes('#e35c36', 'cap', 'base', 'cream', 'sage', 'blue') },
  { id: 'table', category: 'Furniture', name: 'Tea table', sprite: 2,
    description: 'Tea for two on turned wooden legs.',
    variants: finishes('#d58a42', 'top', 'legs', 'rose', 'sage', 'blue') },
  { id: 'tree', category: 'Plants', name: 'Citrus tree', sprite: 7,
    description: 'A sunny little tree in a clay pot.',
    variants: finishes('#c57443', 'pot', 'rim', 'cream', 'rose', 'blue') },
  { id: 'chair', category: 'Furniture', name: 'Moss armchair', sprite: 4,
    description: 'A deep seat with a gingham pillow.',
    variants: finishes('#999332', 'fabric', 'pillow', 'cream', 'rose', 'blue') },
  { id: 'shelf', category: 'Furniture', name: 'Oak bookcase', sprite: 6,
    description: 'A leafy nook for favorite reads.',
    variants: finishes('#c38044', 'frame', 'shelves', 'cream', 'sage', 'blue') },
  { id: 'bed', category: 'Furniture', name: 'Blossom bed', sprite: 5,
    description: 'A patchwork quilt and woven ears.',
    variants: finishes('#efab96', 'quilt', 'basket', 'cream', 'sage', 'blue') }
];

export const slotNames = {
  chair:'Reading chair', bed:'Resting spot', shelf:'Display corner', lamp:'Bedside accent',
  table:'Tea corner', tree:'Plant stand', rug:'Floor covering'
};

const additions = [
  ['cushion','Daisy floor cushion','Furniture','bed','A plump embroidered seat for afternoon naps.'],
  ['sunflowers','Potted sunflowers','Plants','tree','A little sunshine in a hand-painted pot.'],
  ['painting','Hillside painting','Decor','shelf','A framed view of the valley resting against the wall.'],
  ['record','Record player','Decor','lamp','A tiny turntable in a travel case.'],
  ['rocker','Rocking chair','Furniture','chair','Curved oak runners and a soft checked pillow.'],
  ['baking','Baking station','Furniture','table','A stand mixer and flour ready for a batch of buns.'],
  ['fireplace','Cottage fireplace','Furniture','shelf','A glowing hearth with a lantern on the mantel.'],
  ['aquarium','Goldfish aquarium','Decor','shelf','A little school of goldfish above a wooden cabinet.']
];

export const furniture = [
  ...originals.map(piece=>({...piece,slot:piece.id})),
  ...additions.map(([id,name,category,slot,description],sprite)=>({
    id,name,category,slot,description,sprite,sheet:'collection',
    variants: finishes(id==='sunflowers'?'#cd6036':id==='painting'?'#d89644':'#888639',
      'body','accent','cream','rose','blue')
  }))
];

export function replacement(item,owned) {
  return furniture.find(other=>other.slot===item.slot && other.id!==item.id && owned[other.id]);
}

export function availableFurniture(shop) {
  return shop ? furniture.filter(piece=>Number.isInteger(shop.prices[piece.id])) : furniture;
}

export function itemState(shop, id) {
  if (!shop) return null;
  if (Object.hasOwn(shop.owned, id)) return shop.owned[id] ? 'store' : 'place';
  return shop.points >= shop.prices[id] ? 'buy' : 'locked';
}
