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

// The sprite sheet is a three-by-three grid. Coordinates are percentages of
// the room's width and height. Prices and ownership come from pet_shop().
export const furniture = [
  { id: 'rug', category: 'Decor', name: 'Daisy rug', sprite: 1,
    description: 'Soft braids and a ring of daisies.',
    variants: finishes('#b7a660', 'weave', 'trim', 'rose', 'sage', 'blue'),
    x: 49, y: 75, width: 37 },
  { id: 'lamp', category: 'Decor', name: 'Mushroom lamp', sprite: 3,
    description: 'A warm glow under a spotted cap.',
    variants: finishes('#e35c36', 'cap', 'base', 'cream', 'sage', 'blue'),
    x: 29, y: 54, width: 14 },
  { id: 'table', category: 'Furniture', name: 'Tea table', sprite: 2,
    description: 'Tea for two on turned wooden legs.',
    variants: finishes('#d58a42', 'top', 'legs', 'rose', 'sage', 'blue'),
    x: 67, y: 83, width: 20 },
  { id: 'tree', category: 'Plants', name: 'Citrus tree', sprite: 7,
    description: 'A sunny little tree in a clay pot.',
    variants: finishes('#c57443', 'pot', 'rim', 'cream', 'rose', 'blue'),
    x: 9, y: 75, width: 16 },
  { id: 'chair', category: 'Furniture', name: 'Moss armchair', sprite: 4,
    description: 'A deep seat with a gingham pillow.',
    variants: finishes('#999332', 'fabric', 'pillow', 'cream', 'rose', 'blue'),
    x: 25, y: 76, width: 21 },
  { id: 'shelf', category: 'Furniture', name: 'Oak bookcase', sprite: 6,
    description: 'A leafy nook for favorite reads.',
    variants: finishes('#c38044', 'frame', 'shelves', 'cream', 'sage', 'blue'),
    x: 12, y: 49, width: 19 },
  { id: 'bed', category: 'Furniture', name: 'Blossom bed', sprite: 5,
    description: 'A patchwork quilt and woven ears.',
    variants: finishes('#efab96', 'quilt', 'basket', 'cream', 'sage', 'blue'),
    x: 86, y: 70, width: 24 }
];

export function itemState(shop, id) {
  if (!shop) return null;
  if (Object.hasOwn(shop.owned, id)) return shop.owned[id] ? 'store' : 'place';
  return shop.points >= shop.prices[id] ? 'buy' : 'locked';
}

export const collections = {
  Spring: {title:'Blossom mornings', pieces:['bed','rug','tree']},
  Summer: {title:'Citrus picnic', pieces:['tree','table','rug']},
  Autumn: {title:'Forest reading nook', pieces:['chair','shelf','lamp']},
  Winter: {title:'Fireside tea', pieces:['lamp','table','chair','bed']}
};
