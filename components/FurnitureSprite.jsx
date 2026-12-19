import { useEffect, useRef } from 'react';
import { appearance } from '../lib/furniture.mjs';
import { tintPixels } from '../lib/furniture-art.mjs';

const sheets = {
  classic: { src:'/cottage/pieces.webp', columns:3, rows:3 },
  collection: { src:'/cottage/collection.webp', columns:4, rows:2 }
};

export function Sprite({ cell, sheet='classic' }) {
  const {src,columns,rows}=sheets[sheet];
  return <span aria-hidden="true" className="cottage-sprite"
    style={{ backgroundImage:'url('+src+')', backgroundSize:columns*100+'% '+rows*100+'%',
      backgroundPosition: (cell%columns)*100/(columns-1)+'% '+Math.floor(cell/columns)*100/(rows-1)+'%' }} />;
}

export default function FurnitureSprite({ piece, variant }) {
  const finish = appearance(piece, variant);
  const canvas = useRef(null);
  useEffect(() => {
    const target = canvas.current;
    const ctx = target?.getContext('2d');
    if (!ctx) return;
    const {src,columns}=sheets[piece.sheet ?? 'classic'];
    const sheet = new Image();
    sheet.onload = () => {
      const size = sheet.naturalWidth / columns;
      target.width = target.height = size;
      ctx.drawImage(sheet, piece.sprite % columns * size, Math.floor(piece.sprite / columns) * size,
        size, size, 0, 0, size, size);
      const pixels = ctx.getImageData(0,0,size,size);
      tintPixels(pixels, piece.id, finish.materials);
      ctx.putImageData(pixels,0,0);
      target.hidden = false;
    };
    sheet.src = src;
    return () => { sheet.onload = null; };
  }, [piece, finish]);

  if (!finish.materials) return <Sprite cell={piece.sprite} sheet={piece.sheet}/>;
  return <span aria-hidden="true" className="cottage-sprite painted" data-variant={finish.id}>
    <Sprite cell={piece.sprite} sheet={piece.sheet}/>
    <canvas ref={canvas} hidden />
  </span>;
}
