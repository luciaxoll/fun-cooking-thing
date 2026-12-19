// Masks use normalized cell positions and the paint's hue, so grain, seams,
// highlights and motifs survive without a second sheet per palette.
const moss = hue => hue>=46 ? 'body' : hue<19 ? 'accent' : null;
const regions = {
  cushion: (_x,_y,h) => moss(h),
  sunflowers: (_x,y,h) => y>.68 && h<31 ? (y<.75?'accent':'body') : null,
  painting: (x,y,h) => x<.18 || x>.82 || y<.23 || y>.76 ? (h<24?'accent':'body') : null,
  record: (_x,y,h) => y<.47 || y>.72 ? moss(h) : null,
  rocker: (_x,_y,h) => moss(h),
  baking: (x,y,h) => y>.48 ? moss(h) : x<.5 && h<19 ? 'accent' : null,
  fireplace: (x,y,h) => y>.24 && (x<.29 || x>.71 || y<.46 || y>.84) ? moss(h) : null,
  aquarium: (_x,y,h) => y>.65 ? moss(h) : null,
  rug: (x,y,h) => h >= 41 ? 'weave' : h >= 28 && Math.hypot(x-.5,(y-.53)*2) > .39 ? 'trim' : null,
  chair: (_x,y,h) => h >= 42 ? 'fabric' : h < 22 && y < .62 ? 'pillow' : null,
  lamp: (_x,y,h) => y < .47 ? (h < 28 ? 'cap' : null) : 'base',
  tree: (x,y) => y > .78 && Math.abs(x-.5) < .21 ? (y < .85 ? 'rim' : 'pot') : null,
  table: (x,y,h) => h < 44 && (y > .56 || Math.hypot(x-.34,(y-.35)*1.15) > .22 && Math.hypot(x-.65,(y-.43)*1.4) > .19) ? (y < .71 ? 'top' : 'legs') : null,
  shelf: (x,y,h) => h < 42 && (x < .21 || x > .76 || y < .25 || y > .76)
    ? 'frame' : y > .45 && y < .50 ? 'shelves' : null,
  bed: (x,y,h) => h < 24 && y > .42 && y < .77 ? 'quilt' : h >= 25 && h < 42 && (y > .75 || y < .25 || x > .8 || x < .21) ? 'basket' : null
};

export function tintPixels({data, width, height}, piece, materials) {
  const region = regions[piece];
  if (!region || !materials) return;
  const colors = Object.fromEntries(Object.entries(materials).map(([name, hex]) =>
    [name, hex.slice(1).match(/../g).map(c => Number.parseInt(c,16))]));
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i+3]) continue;
    const r=data[i], g=data[i+1], b=data[i+2];
    const range=Math.max(r,g)-b;
    if (range < 12 || r < b || g < b) continue;
    const hue=60*(r>=g ? (g-b)/range : 2-(r-b)/range);
    const color=colors[region((i/4%width)/width,Math.floor(i/4/width)/height,hue)];
    if (!color) continue;
    const light=(r*.3+g*.6+b*.1)/255;
    const blend=Math.min(1,(range-12)/28);
    for (let c=0;c<3;c++) {
      const shade=light < .62 ? color[c]*light/.62 : color[c]+(255-color[c])*(light-.62)/.38;
      data[i+c]+=blend*(shade-data[i+c]);
    }
  }
}
