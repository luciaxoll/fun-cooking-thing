// The sprite sheet is a three-by-three grid. Coordinates are percentages of
// the room's width and height. Prices and ownership come from pet_shop().
export const furniture = [
  { id: 'rug', category: 'Decor', name: 'Daisy rug', sprite: 1, x: 49, y: 75, width: 37 },
  { id: 'lamp', category: 'Decor', name: 'Mushroom lamp', sprite: 3, x: 29, y: 54, width: 14 },
  { id: 'table', category: 'Furniture', name: 'Tea table', sprite: 2, x: 67, y: 83, width: 20 },
  { id: 'tree', category: 'Plants', name: 'Citrus tree', sprite: 7, x: 9, y: 75, width: 16 },
  { id: 'chair', category: 'Furniture', name: 'Moss armchair', sprite: 4, x: 25, y: 76, width: 21 },
  { id: 'shelf', category: 'Furniture', name: 'Oak bookcase', sprite: 6, x: 12, y: 49, width: 19 },
  { id: 'bed', category: 'Furniture', name: 'Blossom bed', sprite: 5, x: 86, y: 70, width: 24 }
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
