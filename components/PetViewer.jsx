'use client';

import { Component, Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Center, OrbitControls, Resize, useAnimations, useGLTF } from '@react-three/drei';

function StarterPet() {
  return <>
    <mesh position={[0, 0.62, 0]} scale={[0.55, 0.6, 0.44]}>
      <sphereGeometry args={[1, 32, 24]} /><meshStandardMaterial color="#d5b7e8" />
    </mesh>
    <mesh position={[0, 1.2, 0.08]} scale={[0.48, 0.43, 0.4]}>
      <sphereGeometry args={[1, 32, 24]} /><meshStandardMaterial color="#ebe0f6" />
    </mesh>
    {[-1, 1].map(side => <group key={side}>
      <mesh position={[side * 0.27, 1.69, 0.02]} rotation={[0, 0, -side * 0.24]} scale={[0.13, 0.4, 0.12]}>
        <sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#ebe0f6" />
      </mesh>
      <mesh position={[side * 0.16, 1.24, 0.437]} scale={[0.045, 0.065, 0.027]}>
        <sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#302937" />
      </mesh>
      <mesh position={[side * 0.28, 1.12, 0.4]} scale={[0.08, 0.044, 0.023]}>
        <sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#f1abc4" />
      </mesh>
      <mesh position={[side * 0.26, 0.12, 0.25]} scale={[0.21, 0.12, 0.24]}>
        <sphereGeometry args={[1, 20, 12]} /><meshStandardMaterial color="#ebe0f6" />
      </mesh>
    </group>)}
    <mesh position={[0, 1.13, 0.48]} scale={[0.038, 0.027, 0.025]}>
      <sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#8e5676" />
    </mesh>
    <mesh position={[0, 0.48, -0.42]} scale={[0.18, 0.18, 0.18]}>
      <sphereGeometry args={[1, 20, 12]} /><meshStandardMaterial color="#ebe0f6" />
    </mesh>
  </>;
}

function CustomPet({ url, idle, motion }) {
  const { scene, animations } = useGLTF(url);
  const { actions } = useAnimations(animations, scene);
  useEffect(() => {
    const action = motion && idle ? actions[idle] : null;
    action?.reset().play();
    return () => action?.stop();
  }, [actions, idle, motion]);
  return <Resize height={2.1}><Center bottom><primitive object={scene} /></Center></Resize>;
}

function Pet({ asset, motion }) {
  const group = useRef(null);
  useFrame(({ clock }) => {
    if (group.current) group.current.position.y = motion ? 0.13 * Math.abs(Math.sin(clock.elapsedTime * 2.8)) : 0;
  });
  return <group ref={group}>
    {asset?.model_url ? <CustomPet url={asset.model_url} idle={asset.idle_clip} motion={motion} /> : <StarterPet />}
  </group>;
}

class RenderingBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default function PetViewer({ asset, portrait, expanded, embedded = false }) {
  const [motion, setMotion] = useState(false);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setMotion(!media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  const fallback = <div className="pet-fallback">{portrait ? <img src={portrait} alt="Your pet portrait" /> : <span role="img" aria-label="Bunny">🐰</span>}<small>3D view unavailable</small></div>;
  return <>
    <div className={'stage' + (expanded ? ' expanded' : '')}>
      <RenderingBoundary key={asset?.id ?? 'starter'} fallback={fallback}>
        <Canvas camera={{ position: [0, 1.6, 4.2], fov: 39 }} dpr={[1, 1.75]} fallback={fallback}>
          <ambientLight intensity={1.9} />
          <directionalLight position={[3, 5, 4]} intensity={2.5} />
          <directionalLight position={[-3, 2, -4]} intensity={1} />
          <Suspense fallback={null}><Pet asset={asset} motion={motion} /></Suspense>
          <OrbitControls target={[0, 1, 0]} enablePan={false} enableZoom={false} enableDamping={false} minPolarAngle={0.9} maxPolarAngle={1.65} />
        </Canvas>
      </RenderingBoundary>
    </div>
    {!embedded && <div className="row related"><small>Drag to rotate your pet.</small><button className="secondary" type="button" aria-pressed={!motion} onClick={() => setMotion(value => !value)}>{motion ? 'Pause bounce' : 'Play bounce'}</button></div>}
  </>;
}
