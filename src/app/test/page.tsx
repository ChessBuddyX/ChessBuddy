"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowDown, Monitor, RotateCcw, Smartphone } from "lucide-react";
import { useStudy } from "./Study";
import Workspace from "./Workspace";
import s from "./page.module.css";

const mobile = [
  ["Board first", "Tap a tool to pull up a sheet. Close it for the largest board."],
  ["Adjustable split", "Drag the grip below the moves to set the board height."],
  ["Study mode", "Keep a small reference board beside the move while you read."],
];
const desktop = [
  ["Compact", "A single toolbar with analysis and history side by side with the board."],
  ["Adjustable", "Drag the vertical divider for board width and the horizontal one for history."],
  ["Immersive", "Start with the board alone. Open a tool from the rail when you need it."],
];

function Title({phone=false}: {phone?:boolean}) {
  const Icon=phone?Smartphone:Monitor;
  return <h2 className={s.title}><Icon size={20}/> {phone?"Mobile":"Desktop"} <small>0{phone?1:2} / 02</small></h2>;
}

export default function TestPage(){
  const study=useStudy();
  const [phone,setPhone]=useState(0);
  const [desk,setDesk]=useState(0);
  const [scale,setScale]=useState(1);
  const [fit,setFit]=useState(true);
  const frame=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const observer=new ResizeObserver(([entry])=>setScale(Math.min(1,entry.contentRect.width/960)));
    observer.observe(frame.current!);
    return ()=>observer.disconnect();
  },[]);
  return <main className={s.page}>
    <div className={s.wrap}>
      <header className={s.intro}>
        <div>
          <div className={s.eyebrow}>ChessBuddy <i/> Layout lab</div>
          <h1>Chess workspace</h1>
          <p>One game, six layouts. Moves and board flips sync across previews. Analysis and coaching use sample data.</p>
        </div>
        <div className={s.links}>
          <a href="#desktop">Desktop <ArrowDown size={15}/></a>
          <button onClick={()=>{study.reset();if(study.flipped)study.flip()}}><RotateCcw size={15}/> Reset game</button>
        </div>
      </header>
      <section aria-label="Mobile layouts">
        <Title phone/>
        <div className={s.switches}>
          {mobile.map(([label],i)=><button key={label} onClick={()=>setPhone(i)} aria-pressed={phone===i}><b>{"ABC"[i]}</b>{label}</button>)}
        </div>
        <div className={s.phones}>
          {mobile.map(([label,help],i)=><article key={label} data-selected={phone===i} aria-label={"Mobile "+label}>
            <div className={s.caption}><b>{"ABC"[i]}</b><h3>{label}</h3><p>{help}</p></div>
            <Workspace mode={i} study={study} phone/>
          </article>)}
        </div>
      </section>
      <section id="desktop" aria-label="Desktop layouts" className={s.desktopSection}>
        <Title/>
        <div className={s.options}>
          {desktop.map(([label,help],i)=><button key={label} aria-pressed={desk===i} onClick={()=>setDesk(i)}>
            <b>{"ABC"[i]}</b><strong>{label}</strong><span>{help}</span>
          </button>)}
        </div>
        <div className={s.tip}><span>{desktop[desk][1]}</span>
          {scale<1&&<button onClick={()=>setFit(!fit)}>{fit?"Actual size":"Fit preview"}</button>}
        </div>
        <div className={s.desktopFrame} ref={frame} style={{"--scale":fit?scale:1} as CSSProperties}>
          <Workspace key={desk} mode={desk} study={study} phone={false}/>
        </div>
      </section>
    </div>
  </main>;
}
