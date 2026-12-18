import { useEffect, useRef } from 'react';
import { appearance } from '../lib/furniture.mjs';
import { tintPixels } from '../lib/furniture-art.mjs';

export function Sprite({ cell }) {
  return <span aria-hidden="true" className="cottage-sprite"
    style={{ backgroundPosition: (cell % 3) * 50 + '% ' + Math.floor(cell / 3) * 50 + '%' }} />;
}

export default function FurnitureSprite({ piece, variant }) {
  const finish = appearance(piece, variant);
  const canvas = useRef(null);
  useEffect(() => {
    const target = canvas.current;
    const ctx = target?.getContext('2d');
    if (!ctx) return;
    const sheet = new Image();
    sheet.onload = () => {
      const size = sheet.naturalWidth / 3;
      target.width = target.height = size;
      ctx.drawImage(sheet, piece.sprite % 3 * size, Math.floor(piece.sprite / 3) * size,
        size, size, 0, 0, size, size);
      const pixels = ctx.getImageData(0,0,size,size);
      tintPixels(pixels, piece.id, finish.materials);
      ctx.putImageData(pixels,0,0);
      target.hidden = false;
    };
    sheet.src = '/cottage/pieces.webp';
    return () => { sheet.onload = null; };
  }, [piece, finish]);

  if (!finish.materials) return <Sprite cell={piece.sprite}/>;
  return <span aria-hidden="true" className="cottage-sprite painted" data-variant={finish.id}>
    <Sprite cell={piece.sprite}/>
    <canvas ref={canvas} hidden />
  </span>;
}
