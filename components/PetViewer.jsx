'use client';

import { Component, Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Center, Clone, OrbitControls, Resize, useAnimations, useGLTF } from '@react-three/drei';

import { MathUtils } from 'three';
import StarterPet from './StarterPet';
import Mochi from './Mochi';

function CustomPet({ url, idle, motion }) {
  const { scene, animations } = useGLTF(url);
  const model = useRef(null);
  const { actions } = useAnimations(animations, model);
  useEffect(() => {
    const action = motion && idle ? actions[idle] : null;
    action?.reset().play();
    return () => action?.stop();
  }, [actions, idle, motion]);
  return <Resize height={2.1}><Center bottom><Clone ref={model} object={scene} /></Center></Resize>;
}

function Pet({ asset, motion, item, mood }) {
  const group = useRef(null);
  const asleep = mood === 'sleep';
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    const jumping = ['excited','celebrate'].includes(mood);
    const y = asleep ? 0 : jumping ? .21*Math.abs(Math.sin(t*6)) : .04*(1-Math.cos(t*2.4));
    const tilt = asleep ? -.1 : mood === 'eat' ? .09*Math.sin(t*10) :
      mood === 'greet' || mood === 'happy' ? .12*Math.sin(t*6) : 0;
    const body = group.current;
    body.position.y = motion ? MathUtils.damp(body.position.y,y,16,delta) : 0;
    body.rotation.z = motion ? MathUtils.damp(body.rotation.z,tilt,12,delta) : 0;
    body.scale.y = asleep ? .88 : motion ? 1+.014*Math.sin(t*2.4) : 1;
  });
  return <group ref={group}>
    {asset?.model_url ? <CustomPet url={asset.model_url} idle={asset.idle_clip} motion={motion && !asleep} />
      : <StarterPet motion={motion} item={item}/>}
  </group>;
}

class RenderingBoundary extends Component {
  state = { failed: false };
  componentDidCatch() { this.props.onFailure(); }
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default function PetViewer({ asset, portrait, expanded, embedded = false, item, mood, onTap }) {
  const start = useRef(null);
  function tap(event) {
    const from = start.current;
    start.current = null;
    if (from && Math.hypot(from.x-event.clientX,from.y-event.clientY) < 5) onTap?.();
  }
  const [failed, setFailed] = useState(false);
  const [motion, setMotion] = useState(false);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setMotion(!media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  const fallback = <div className="pet-fallback">
    {portrait && asset?.model_url ? <img src={portrait} alt="Your pet portrait" /> : <Mochi item={item} mood={mood}/>}
    {!embedded && <small>3D view unavailable</small>}
  </div>;
  return <>
    <div onPointerDown={event => { start.current = {x:event.clientX,y:event.clientY}; }}
      onPointerUp={tap} className={'stage' + (expanded ? ' expanded' : '')}>
      {failed ? fallback : <RenderingBoundary onFailure={() => setFailed(true)} key={asset?.id ?? 'starter'} fallback={fallback}>
        <Canvas camera={{ position: [0, 1.38, 4.2], fov: 39 }} dpr={[1, 1.75]} fallback={fallback}>
          <ambientLight intensity={1.48} />
          <directionalLight position={[-3, 5, 4]} intensity={1.86} />
          <directionalLight position={[3, 2, -4]} intensity={2.2} color="#ffdcc4" />
          <Suspense fallback={null}><Pet asset={asset} motion={motion} item={item} mood={mood} /></Suspense>
          <OrbitControls target={[0, 1.13, 0]} enablePan={false} enableZoom={false} enableDamping={false} minPolarAngle={0.9} maxPolarAngle={1.65} />
        </Canvas>
      </RenderingBoundary>}
    </div>
    {!embedded && !failed && <div className="row related"><small>Drag to rotate your pet.</small><button className="secondary" type="button" aria-pressed={!motion} onClick={() => setMotion(value => !value)}>{motion ? 'Pause bounce' : 'Play bounce'}</button></div>}
  </>;
}
