// Coordinates are [center x, center y, width] in a 100-unit-wide room.
// The rug is a floor layer. Its painted area occupies the middle half of its cell.
export const rooms = {
  1: {
    art: 'nook', height: 78, wall: 49, seam: 63,
    feature: 'A little round window under the rafters.',
    pet: [47,56,22], spots:{ window:[48,48,19] },
    pieces: {
      shelf:[13,46,18], lamp:[29,50,11], tree:[69,48,15], bed:[88,58,21],
      chair:[17,66,19], rug:[44,66,33], table:[69,68,16]
    }
  },
  2: {
    art: 'room', height: 72, wall: 39, seam: 56.5,
    feature: 'More floor space and a wide window overlooking the hills.',
    pet: [47,49,21], spots:{ window:[48,39,18] },
    pieces: {
      shelf:[11,44,15], lamp:[26,43,11], tree:[70,45,13], bed:[88,59,20],
      chair:[18,61,18], rug:[44,59,32], table:[69,61,16]
    }
  },
  3: {
    art: 'reading', height: 70, wall: 36, seam: 63,
    feature: 'A sunny reading alcove with a built-in bench and space for your armchair.',
    pet: [51,48,20], spots:{ window:[50,36,17] },
    pieces: {
      shelf:[31,42,14], lamp:[7,41,10], tree:[71,43,14], bed:[90,54,18],
      chair:[14,55,18], rug:[48,57,31], table:[72,59,16]
    }
  },
  4: {
    art: 'kitchen', height: 69, wall: 33, seam: 58,
    feature: 'A kitchen with tiled counters and a stove beside your reading nook.',
    pet: [43,46,20], spots:{ window:[42,35,17], stove:[80,34,15] },
    pieces: {
      shelf:[25,40,14], lamp:[7,39,10], tree:[90,41,14], bed:[86,58,18],
      chair:[15,57,18], rug:[41,55,30], table:[66,51,17]
    }
  },
  5: {
    art: 'garden', height: 68, wall: 30, seam: 58,
    feature: 'A glass garden room opens onto a flower-lined path beyond the kitchen.',
    pet: [46,45,19], spots:{ window:[49,31,16], stove:[84,30,15], garden:[23,31,15] },
    pieces: {
      shelf:[67,38,15], lamp:[31,35,10], tree:[9,37,14], bed:[87,52,19],
      chair:[18,53,18], rug:[44,54,30], table:[68,56,16]
    }
  }
};

export function position([x,y,size], height) {
  return { left:x+'%', top:(100*y/height)+'%', width:size+'%' };
}
