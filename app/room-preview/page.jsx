import { notFound } from 'next/navigation';
import Cottage from '../../components/Cottage';
import RoomScene from '../../components/RoomScene';
import { rooms } from '../../lib/rooms.mjs';
import { originals as furniture } from '../../lib/furniture.mjs';

export default function RoomPreview() {
  if (process.env.NODE_ENV !== 'development') notFound();
  const owned = Object.fromEntries(furniture.map(piece=>[piece.id,true]));
  const variants = Object.fromEntries(furniture.map((piece,i)=>[piece.id,piece.variants[1+i%3].id]));
  return <main>
    <h1>Room studies</h1>
    <p><a href="#shop-preview">Preview all 15 pieces and finishes</a></p>
    {Object.entries(rooms).map(([stage,layout])=><section key={stage}>
      <h2>Stage {stage}</h2>
      <p>{layout.feature}</p>
      <div className="workspace">
        <RoomScene stage={stage}/>
        <RoomScene stage={stage} owned={owned} variants={variants}/>
      </div>
    </section>)}
    <section id="shop-preview">
      <h2>Shop preview</h2>
      <p>Sample room only. Purchases and saves are disabled.</p>
      <Cottage shopping signedIn={false} pet={{room_level:3}}/>
    </section>
  </main>;
}
