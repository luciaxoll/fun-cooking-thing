import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { showMandarin } from './Mochi';

const fur = '#ed9c50', muzzle = '#ae6941', paw = '#945536', cream = '#fff6e5', berry = '#ec7785', ink = '#42221c';

function Puff({ at, size, color = fur, tilt = 0 }) {
  return <mesh position={at} rotation={[0,0,tilt]} scale={size}>
    <sphereGeometry args={[1,40,28]} /><meshStandardMaterial color={color} roughness={.84}/>
  </mesh>;
}

function Ring({ at, size }) {
  return <mesh position={at} rotation={[0,0,Math.PI]}>
    <torusGeometry args={[size,.019,8,36]}/><meshStandardMaterial color={ink}/>
  </mesh>;
}

function Hat({ item }) {
  switch (item) {
    case 'bow': return <group position={[.4,.344,.282]} rotation={[0,0,-.34]}>
      {[-1,1].map(s=><Puff key={s} at={[s*.12,0,0]} size={[.125,.14,.068]} color={berry}/>)}
      <Puff at={[0,0,.035]} size={.083} color="#ffb6ae"/>
    </group>;
    case 'glasses': return <>
      {[-1,1].map(s=><group key={s}>
        <Ring at={[s*.367,.044,.571]} size={.174}/>
        <Puff at={[s*.535,.044,.287]} size={[.02,.02,.29]} color={ink}/>
      </group>)}
      <Puff at={[0,.059,.571]} size={[.2,.02,.018]} color={ink}/>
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
    <Puff at={[0,.52,-.07]} size={[.6,.52,.59]}/>
    <Puff at={[0,.425,.37]} size={[.355,.31,.203]} color="#ffcf8b"/>
    {[-1,1].map(s=><group key={s}>
      <Puff at={[s*.38,.28,-.172]} size={[.256,.268,.374]}/>
      <Puff at={[s*.35,.116,.316]} size={[.194,.116,.252]} color={paw}/>
      <Puff at={[s*.44,.502,.308]} size={[.142,.226,.146]} tilt={-s*.34}/>
      <Puff at={[s*.398,.365,.359]} size={[.114,.089,.113]} color={paw}/>
    </group>)}
    {item==='scarf' && <>
      <Puff at={[0,.73,0]} size={[.59,.136,.588]} color="#77bfa0"/>
      <Puff at={[-.23,.53,.536]} size={[.105,.23,.055]} color="#77bfa0" tilt={-.26}/>
    </>}
    {item==='bag' && <>
      <Puff at={[0,.55,.54]} size={[.46,.03,.03]} color="#a66437" tilt={-.52}/>
      <Puff at={[.29,.37,.55]} size={[.2,.16,.087]} color="#e6a238"/>
      <Puff at={[.29,.42,.61]} size={[.19,.092,.056]} color="#ffca60"/>
      <Puff at={[.29,.38,.67]} size={.034} color={cream}/>
    </>}
    <group ref={head} position={[0,1.185,.088]}>
      <Puff at={[0,0,0]} size={[.695,.51,.553]}/>
      <Puff at={[0,-.155,.484]} size={[.304,.196,.22]} color={muzzle}/>
      {[-1,1].map(s=><group key={s}>
        <Puff at={[s*.452,.35,-.08]} size={[.141,.17,.093]} tilt={-s*.48} color={muzzle}/>
        <Puff at={[s*.452,.354,-.03]} size={[.086,.112,.057]} tilt={-s*.48} color="#703a25"/>
        <Puff at={[s*.424,-.091,.414]} size={[.102,.053,.035]} color="#f18d70"/>
        <Puff at={[s*.105,-.086,.675]} size={[.024,.051,.018]} tilt={-s*.66} color={ink}/>
        <mesh position={[s*.063,-.131,.692]} rotation={[0,0,Math.PI*1.5-.78]}>
          <torusGeometry args={[.091,.013,8,24,1.56]}/>
          <meshStandardMaterial color={ink}/>
        </mesh>
      </group>)}
      <Puff at={[0,-.16,.702]} size={[.012,.041,.013]} color={ink}/>
      <group position={[0,.038,0]}>
        <group ref={eyes}>
          {[-1,1].map(s=><group key={s}>
            <Puff at={[s*.356,0,.473]} size={[.056,.066,.041]} color={ink}/>
            <Puff at={[s*.356-.014,.02,.511]} size={.017} color={cream}/>
          </group>)}
        </group>
      </group>
      {showMandarin(item) && <group position={[0,.642,0]}>
        <Puff at={[0,0,0]} size={[.218,.172,.207]} color="#ff9114"/>
        <Puff at={[0,.173,0]} size={[.021,.066,.022]} tilt={.32} color="#53652b"/>
        <Puff at={[.104,.202,0]} size={[.137,.047,.073]} tilt={.38} color="#79a640"/>
      </group>}
      <Hat item={item}/>
    </group>
  </>;
}
