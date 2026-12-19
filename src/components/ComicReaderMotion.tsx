import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { validPlacement } from '../data/comic-reader-motion.mjs';
import type { ComicReaderMotion as Motion, Rect } from '../data/comic-reader-motion.mjs';

function bounds(rect: Rect, w: number, h: number): CSSProperties {
  const [x,y,rw,rh]=rect;
  return {left:`${100*x/w}%`,top:`${100*y/h}%`,width:`${100*rw/w}%`,height:`${100*rh/h}%`};
}
export default function ComicReaderMotion({clip,base,imageSrc,pageWidth,pageHeight}:{
  clip: Motion; base:string; imageSrc:string; pageWidth:number; pageHeight:number;
}) {
  const video=useRef<HTMLVideoElement>(null);
  const layer=useRef<HTMLDivElement>(null);
  const [visible,setVisible]=useState(false);
  const [ready,setReady]=useState(false);
  const valid=validPlacement(clip)&&clip.pageSize[0]===pageWidth&&clip.pageSize[1]===pageHeight;
  useEffect(()=>{
    const player=video.current, node=layer.current;
    if(!valid||!player||!node)return;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    let inView=false, disposed=false;
    const stop=()=>{player.pause();setVisible(false);};
    const sync=()=>{
      if(disposed)return;
      if(!inView||document.hidden||reduced.matches){stop();return;}
      player.muted=true;
      void player.play().catch(()=>{if(!disposed)setVisible(false);});
    };
    const observer=new IntersectionObserver(entries=>{
      inView=entries.some(e=>e.isIntersecting);
      sync();
    },{threshold:0.01});
    observer.observe(node);
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener('change',sync);
    return ()=>{
      disposed=true;observer.disconnect();
      document.removeEventListener('visibilitychange',sync);
      reduced.removeEventListener('change',sync);
      player.pause();
    };
  },[valid]);
  if(!valid)return null;
  const [w,h]=clip.pageSize;
  return <div ref={layer} className="comic-panel-motion-layer" style={bounds(clip.rect,w,h)} aria-hidden="true">
    <video ref={video} src={base+clip.file} muted playsInline autoPlay preload="metadata"
      className="comic-panel-motion-video" style={{opacity:ready&&visible?1:0}}
      onLoadedMetadata={e=>{
        const v=e.currentTarget;
        if(v.videoWidth===clip.sourceSize[0]&&v.videoHeight===clip.sourceSize[1])setReady(true);
        else {v.pause();setReady(false);}
      }}
      onPlaying={()=>setVisible(true)} onPause={()=>setVisible(false)} onWaiting={()=>setVisible(false)}
      onEnded={()=>setVisible(false)} onError={()=>{setVisible(false);setReady(false);}} />
    {ready&&visible&&clip.protectedRects.map((r,i)=>{
      const [x,y,rw,rh]=r,[px,py,pw,ph]=clip.rect;
      // Repeat only the original pixels under lettering. The parent clips to the verified panel.
      return <div key={i} className="comic-panel-protected" style={{
        left:`${100*(x-px)/pw}%`,top:`${100*(y-py)/ph}%`,width:`${100*rw/pw}%`,height:`${100*rh/ph}%`,
        backgroundImage:`url("${imageSrc}")`,backgroundSize:`${100*w/rw}% ${100*h/rh}%`,
        backgroundPosition:`${rw===w?0:100*x/(w-rw)}% ${rh===h?0:100*y/(h-rh)}%`
      }}/>;
    })}
  </div>;
}
