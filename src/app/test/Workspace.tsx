import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowUpDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, GripHorizontal, GripVertical, Maximize2, Minimize2, PanelRightClose, RotateCcw, X } from "lucide-react";
import ChessBoard from "@/app/components/chess/ChessBoard";
import { History, ToolBody, tools, type Study, type Tool } from "./Study";
import s from "./page.module.css";

type Props = { study: Study; mode: number; phone: boolean };
type SplitProps = { label: string; value: number; change: (n:number)=>void; across?: boolean };

function Divider({label,value,change,across=false}: SplitProps) {
  const [dragging,setDragging] = useState(false);
  const origin = useRef({point:0, size:1, value});
  const Icon = across ? GripVertical : GripHorizontal;
  const set = (n:number) => change(Math.max(0, Math.min(100,Math.round(n))));
  return <button className={s.divider} role="slider" aria-label={label} title={label}
    aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-orientation={across ? "horizontal" : "vertical"}
    onKeyDown={e=>{
      const delta = ({ArrowLeft:-5, ArrowUp:-5, ArrowDown:5, ArrowRight:5, Home:-100, End:100} as Record<string,number>)[e.key];
      if (delta) { e.preventDefault(); set(value+delta); }
    }}
    onPointerDown={e=>{
      const el=e.currentTarget;
      const parent = el.parentElement!;
      const mobile = parent.classList.contains(s.sheetBar);
      const rect=(mobile ? parent.parentElement! : parent).getBoundingClientRect();
      el.setPointerCapture(e.pointerId);
      origin.current={point:across?e.clientX:e.clientY, size:across ? rect.width*.28 : rect.height*.4, value};
      setDragging(true);
    }}
    onPointerMove={e=>{
      if(!dragging || !e.currentTarget.hasPointerCapture(e.pointerId))return;
      const from=origin.current;
      set(from.value+100*((across?e.clientX:e.clientY)-from.point)/from.size);
    }}
    onLostPointerCapture={()=>{
      setDragging(false);
      if (Math.abs(value-50) < 4) change(50);
    }}
    onDoubleClick={()=>set(50)}>
    <Icon size={19}/>
  </button>;
}

export default function Workspace({study,mode,phone}: Props) {
  const [tool,setTool]=useState<Tool>(phone && mode===2?"Coach":"Analysis");
  const [open,setOpen]=useState(phone ? mode!==0 : mode!==2);
  const [expanded,setExpanded]=useState(false);
  const [full,setFull]=useState(false);
  const [ratio,setRatio]=useState(50);
  const [history,setHistory]=useState(45);
  const {go,ply,moves,last,flipped}=study;
  const split=mode===1;
  const rail=!phone && mode===2;
  const reading=phone && mode===2;

  useEffect(()=>{
    if (!full) return;
    const exit=(e:KeyboardEvent)=>{if(e.key==="Escape")setFull(false)};
    document.addEventListener("keydown",exit);
    return ()=>document.removeEventListener("keydown",exit);
  },[full]);

  const board=<div className={s.stage}>
    <div className={s.square}>
      <ChessBoard position={study.fen} captureHistory={moves.slice(0,ply)} lastMove={last}
        boardOrientation={flipped?"black":"white"} isDraggable={!study.ended} onPieceDrop={study.drop}/>
    </div>
    {reading && open && <div className={s.context}>
      <small>Position {ply}</small><b>{last?.san ?? "Start"}</b>
      <span>{study.status}</span>
      <button onClick={()=>{setTool("Moves");setOpen(true)}}>View moves</button>
    </div>}
  </div>;
  const controls=<div className={s.controls}>
    <button aria-label="First move" disabled={!ply} onClick={()=>go(0)}><ChevronsLeft/></button>
    <button aria-label="Previous move" disabled={!ply} onClick={()=>go(ply-1)}><ChevronLeft/></button>
    <button className={s.current} title="View moves" onClick={()=>{setTool("Moves");setOpen(true)}}>
      {last ? Math.ceil(ply/2)+(ply%2?". ":"… ")+last.san : "Start"}
    </button>
    <button aria-label="Next move" disabled={ply===moves.length} onClick={()=>go(ply+1)}><ChevronRight/></button>
    <button aria-label="Last move" disabled={ply===moves.length} onClick={()=>go(moves.length)}><ChevronsRight/></button>
  </div>;
  const nav=<nav className={s.tools} aria-label="Workspace tools">
    {tools.map(([name,Icon])=><button key={name} aria-pressed={open&&tool===name} onClick={()=>{
      if(tool===name&&open&&(phone||rail)){setOpen(false);setExpanded(false)}
      else {setTool(name);setOpen(true)}
    }}><Icon size={17}/>{name}</button>)}
  </nav>;
  const content=<div className={s.content} key={tool}>
    <ToolBody tool={tool} study={study}/>
  </div>;
  const header=<header className={s.toolbar}>
    <div><b>Italian Game</b><span>{study.status}</span></div>
    <button aria-label="Reset game" title="Reset game" onClick={()=>study.reset()}><RotateCcw/></button>
    <button aria-label="Flip board" title="Flip board" onClick={study.flip}><ArrowUpDown/></button>
    <button aria-label={full?"Exit full view":"Full view"} title={full?"Exit full view":"Full view"} onClick={()=>setFull(!full)}>
      {full?<Minimize2/>:<Maximize2/>}
    </button>
  </header>;
  return <div data-mode={mode} data-open={open} data-full={full} data-expanded={expanded}
    className={phone?s.phone:s.desktop}
    style={{"--share":(35+ratio*.4)+"%","--history":(30+history*.4)+"%","--desk":(42+ratio*.28)+"%"} as CSSProperties}>
    {header}
    {phone ? <>
      <div className={s.mobileSpace}>
        <div className={s.play}>{board}{controls}</div>
        {open&&<>
          <div className={s.sheetBar}>
            {split&&!expanded?<Divider label="Resize board" value={ratio} change={setRatio}/>:<b>{tool}</b>}
            <button onClick={()=>setExpanded(!expanded)}>{expanded?"Show board":"Expand"}</button>
            <button aria-label="Close tool" onClick={()=>{setOpen(false);setExpanded(false)}}><X size={16}/></button>
          </div>
          {content}
        </>}
      </div>
      {nav}
    </> : <div className={s.desktopSpace}>
      <div className={s.play}>{board}{controls}</div>
      {split && <Divider across label="Resize tools" value={ratio} change={setRatio}/>}
      {open && <aside className={s.sidebar} data-history={!rail&&tool!=="Moves"}>
        {rail ? <button className={s.close} onClick={()=>setOpen(false)}><PanelRightClose size={17}/> Hide {tool}</button>:nav}
        <div className={s.sidebarSpace}>
          {content}
          {!rail&&tool!=="Moves"&&<>
            {split && <Divider label="Resize history" value={history} change={setHistory}/>}
            <History study={study}/>
          </>}
        </div>
      </aside>}
      {rail&&nav}
    </div>}
  </div>;
}
