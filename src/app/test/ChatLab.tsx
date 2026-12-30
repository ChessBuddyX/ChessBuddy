import OriginMenu from "@/app/components/OriginMenu";
import { useRef, useState, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, GripHorizontal, MoveDiagonal2, RotateCcw, Send } from "lucide-react";
import { buddyExamples } from "../buddyChat";
import { heroes } from "../warriors/WarriorArt";
import { Warrior } from "../warriors/Warriors";
import s from "./ChatLab.module.css";

const prompts = [
  { text: "How do I avoid knight forks?", key: "fork", mood: "thinking" },
  { text: "I hung my queen again.", key: "loss", mood: "alert" },
  { text: "I just won my game!", key: "win", mood: "celebration" },
] as const;
const designs = ["Cloud", "Console", "Journal"];
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));

function Preview({ index }: { index: number }) {
  const [person, setPerson] = useState([2, 3, 4][index]);
  const [topic, setTopic] = useState(0);
  const [next, setNext] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const hero = heroes[person];
  const prompt = prompts[topic];
  const title = "2" + "ABC"[index] + " · " + designs[index];

  function start(event: PointerEvent<HTMLElement>, resize = false) {
    if (!event.isPrimary || event.button !== 0) return;
    const element = box.current!;
    const handle = event.currentTarget;
    const stage = element.closest("[data-stage]")!.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    const x = event.clientX, y = event.clientY;
    const left = element.offsetLeft, top = element.offsetTop;
    handle.setPointerCapture(event.pointerId);
    element.style.zIndex = "5";
    const move = (e: globalThis.PointerEvent) => {
      const dx = e.clientX - x, dy = e.clientY - y;
      if (resize) {
        element.style.width = clamp(rect.width + dx, Math.min(258, stage.width), stage.right - rect.left) + "px";
        element.style.height = clamp(rect.height + dy, 352, stage.bottom - rect.top) + "px";
      } else {
        element.style.left = left + clamp(dx, stage.left - rect.left, stage.right - rect.right) + "px";
        element.style.top = top + clamp(dy, stage.top - rect.top + 40, stage.bottom - rect.bottom) + "px";
      }
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("lostpointercapture", () => {
      handle.removeEventListener("pointermove", move);
      element.style.zIndex = "2";
    }, { once: true });
  }

  return <div className={s.slot}>
    <div ref={box} className={s.box} data-design={index} aria-label={title}>
      <header className={s.handle} onPointerDown={e => start(e)} title="Drag chat">
        <GripHorizontal /><span>{title}</span>
        <div className={s.portrait}><Warrior hero={hero} mood={prompt.mood} /></div>
      </header>
      <div className={s.person}>
        <button aria-label="Previous warrior" onClick={() => setPerson((person + heroes.length - 1) % heroes.length)}><ChevronLeft /></button>
        <strong>{hero.name}</strong>
        <button aria-label="Next warrior" onClick={() => setPerson((person + 1) % heroes.length)}><ChevronRight /></button>
      </div>
      <div className={s.log} key={topic + hero.name} aria-live="polite">
        <div><small>You</small><p>{prompt.text}</p></div>
        <div><small>{hero.name}</small><p>{buddyExamples[hero.name][prompt.key]}</p></div>
      </div>
      <form className={s.compose} onSubmit={e => {
        e.preventDefault();
        setTopic(next);
        setNext((next + 1) % prompts.length);
      }}>
        <OriginMenu label="Sample message" className="min-w-0 flex-1" value={next}
          options={prompts.map((_, i) => i)} format={i => prompts[i].text} onSelect={setNext} />
        <button aria-label="Send sample"><Send /></button>
      </form>
      <div className={s.resize} title="Resize chat" onPointerDown={e => start(e, true)}><MoveDiagonal2 /></div>
    </div>
  </div>;
}

export default function ChatLab() {
  const [reset, setReset] = useState(0);
  return <>
    <div className={s.tools}>Local previews
      <button onClick={() => setReset(reset + 1)}><RotateCcw /> Reset layout</button>
    </div>
    <div className={s.stage} data-stage="" key={reset}>
      {designs.map((design, index) => <Preview key={design} index={index} />)}
    </div>
  </>;
}
