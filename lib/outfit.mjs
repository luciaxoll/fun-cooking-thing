export const slots = {
  Headwear: { bow:'Berry bow', chef:'Chef hat', winter:'Snow cap', strawberry:'Strawberry cap',
    mushroom:'Mushroom hat', flowers:'Flower crown', beret:'Artisan beret', golden:'Golden chef hat' },
  Eyewear: { glasses:'Round glasses', hearts:'Heart shades', mask:'Moon mask' },
  Neckwear: { scarf:'Mint scarf', bandana:'Picnic bandana', bowtie:'Velvet bow tie' },
  Clothing: { bag:'Honey bag', apron:'Chef apron', sweater:'Cable sweater', raincoat:'Lemon raincoat' }
};

export function layers(item) {
  const ids = Array.isArray(item) ? item : item ? [item] : [];
  return Object.keys(slots).map(slot=>ids.find(id=>Object.hasOwn(slots[slot],id)));
}
