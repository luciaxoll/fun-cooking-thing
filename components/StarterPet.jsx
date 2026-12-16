import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

const fur = '#ffddc9', cream = '#fff6e5', berry = '#ec7785', ink = '#4c2c30';

function Puff({ at, size, color = fur, tilt = 0 }) {
  return <mesh position={at} rotation={[0,0,tilt]} scale={size}>
    <sphereGeometry args={[1,28,20]} /><meshStandardMaterial color={color} roughness={.84}/>
  </mesh>;
}

function Ring({ at, size, arc = Math.PI*2 }) {
  return <mesh position={at} rotation={[0,0,Math.PI]}>
    <torusGeometry args={[size,.014,8,36,arc]}/><meshStandardMaterial color={ink}/>
  </mesh>;
}

function Hat({ item }) {
  switch (item) {
    case 'bow': return <group position={[.36,.39,.32]} rotation={[0,0,-.34]}>
      {[-1,1].map(s=><Puff key={s} at={[s*.12,0,0]} size={[.125,.14,.068]} color={berry}/>)}
      <Puff at={[0,0,.035]} size={.083} color="#ffb6ae"/>
    </group>;
    case 'glasses': return <>
      {[-1,1].map(s=><group key={s}>
        <Ring at={[s*.22,0,.536]} size={.173}/>
        <Puff at={[s*.392,0,.26]} size={[.014,.014,.29]} color={ink}/>
      </group>)}
      <Puff at={[0,0,.536]} size={[.062,.015,.018]} color={ink}/>
    </>;
    case 'winter': return <>
      <Puff at={[0,.39,0]} size={[.49,.32,.415]} color="#a99bd7"/>
      <Puff at={[0,.34,0]} size={[.55,.12,.47]} color="#d8c6f4"/>
      <Puff at={[0,.74,0]} size={.124} color={cream}/>
    </>;
    case 'chef': return <group position={[0,.5,.23]}>
      <mesh><cylinderGeometry args={[.29,.26,.28,32]}/><meshStandardMaterial color={cream}/></mesh>
      {[-1,0,1].map(s=><Puff key={s} at={[s*.196,s===0?.26:.19,0]} size={[.182,.175,.23]} color={cream}/>)}
    </group>;
    default: return null;
  }
}

export default function StarterPet({ item, motion }) {
  const head = useRef(null), eyes = useRef(null);
  useFrame(({ clock }) => {
    const t = motion ? clock.elapsedTime : 0;
    head.current.rotation.z = .045*Math.sin(t*1.8);
    eyes.current.scale.y = Math.min(1,.06+Math.abs(t%4.2-3.8)*8);
  });
  return <>
    <Puff at={[0,.51,0]} size={[.48,.49,.42]}/>
    <Puff at={[0,.45,.21]} size={[.36,.35,.24]} color={cream}/>
    <Puff at={[0,.37,-.42]} size={.19} color={cream}/>
    {[-1,1].map(s=><group key={s}>
      <Puff at={[s*.274,.14,.2]} size={[.22,.14,.26]}/>
      <Puff at={[s*.392,.51,.236]} size={[.14,.204,.14]} tilt={-s*.4}/>
    </group>)}
    {item==='scarf' && <>
      <Puff at={[0,.73,0]} size={[.51,.126,.47]} color="#77bfa0"/>
      <Puff at={[-.23,.53,.4]} size={[.105,.23,.055]} color="#77bfa0" tilt={-.26}/>
    </>}
    {item==='bag' && <>
      <Puff at={[0,.55,.44]} size={[.46,.03,.03]} color="#a66437" tilt={-.52}/>
      <Puff at={[.29,.37,.45]} size={[.2,.16,.087]} color="#e6a238"/>
      <Puff at={[.29,.42,.51]} size={[.19,.092,.056]} color="#ffca60"/>
      <Puff at={[.29,.38,.57]} size={.034} color={cream}/>
    </>}
    <group ref={head} position={[0,1.17,.04]}>
      <Puff at={[0,0,0]} size={[.64,.5,.48]}/>
      <Puff at={[0,-.112,.44]} size={[.16,.116,.068]} color={cream}/>
      <Puff at={[0,-.067,.51]} size={[.044,.027,.018]} color="#955255"/>
      {[-1,1].map(s=><group key={s}>
        <Puff at={[s*.31,.613,-.06]} size={[.184,.457,.16]} tilt={-s*.3}/>
        <Puff at={[s*.31,.634,.037]} size={[.103,.332,.092]} tilt={-s*.3} color="#f59796"/>
        <Puff at={[s*.353,-.116,.38]} size={[.109,.06,.037]} color="#fb989b"/>
        <Ring at={[s*.047,-.096,.508]} size={.047} arc={Math.PI}/>
      </group>)}
      <group ref={eyes}>
        {[-1,1].map(s=><group key={s}>
          <Puff at={[s*.22,0,.45]} size={[.072,.098,.046]} color={ink}/>
          <Puff at={[s*.22-.014,.034,.491]} size={.026} color="#ffffff"/>
          <Puff at={[s*.22+.02,-.032,.495]} size={.012} color={cream}/>
        </group>)}
      </group>
      <Hat item={item}/>
    </group>
  </>;
}
