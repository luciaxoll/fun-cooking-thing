// Two clipped views of the same painting keep the architecture intact while
// adjusting floor depth. A small overlap hides subpixel seams at phone sizes.
export default function RoomDecor({ layout }) {
  const {art, wall, height, seam} = layout;
  const src = '/cottage/'+art+'.webp';
  return <div className="room-decor" aria-hidden="true">
    <div style={{height:100*wall/height+'%'}}>
      <img alt="" src={src} style={{height:10000/seam+'%'}}/>
    </div>
    <div style={{height:'calc('+(100*(height-wall)/height)+'% + 1px)'}}>
      <img alt="" src={src} style={{height:10000/(100-seam)+'%'}}/>
    </div>
  </div>;
}
