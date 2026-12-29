'use client';
import {useEffect,useRef,useState} from 'react';
import {Sky} from '../../../../../lib/sky.js';
import {look} from '../../../../../lib/scene.js';
import {nextDark} from '../../../../../lib/aurora.js';
import {D2R} from '../../../../../lib/astro.js';

// The same sky as the front page, looking towards the aurora in the middle of the town's next dark spell.
export default function TownSky({place,kp}){
  const canvas=useRef(null),sky=useRef(null),[paused,setPaused]=useState(false);
  useEffect(()=>{
    const s=sky.current=new Sky(canvas.current),now=Date.now(),nd=nextDark(place,now),t=nd?(nd.from+Math.min(nd.to,nd.from+864e5))/2:now,L=look(place,t,kp);
    s.set(L.scene,true); s.pitch=.27; s.yaw=s.frameBest(L.az*D2R,.27,innerWidth>900?.35:0);
    const calm=matchMedia('(prefers-reduced-motion: reduce)').matches; s.paused=calm; setPaused(calm);
    return ()=>s.stop();
  },[place.lat,place.lon,kp]);
  const flip=()=>{const v=!paused;sky.current.paused=v;sky.current.dirty=2;setPaused(v)};
  return <><canvas ref={canvas} role="img" aria-label="A drawing of the aurora over a dark lake and spruce trees" /><div className="shade" aria-hidden="true" /><button className="still" onClick={flip} aria-label={paused?'Play the moving sky':'Pause the moving sky'}>{paused?'Play':'Pause'}</button></>;
}
