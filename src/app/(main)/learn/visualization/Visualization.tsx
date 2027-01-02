import { ChessKnight, Crosshair, Eye, EyeOff } from "lucide-react";
import { visionDrills, visionLevels, visionSkills, type VisionAnswer, type VisionDrill } from "@/lib/visualization";
import DrillCourse from "../DrillCourse";
import { Diagram } from "../TechniqueCatalog";
import RecallBoard from "./RecallBoard";
import Player from "./Player";

const icons = { squares: Crosshair, recall: Eye, track: ChessKnight, mate: EyeOff };

function detail(item: VisionDrill) {
  if (item.kind === "squares") return item.targets.length + " squares";
  if (item.kind === "recall") return item.fen.split(" ")[0].replace(/[^a-z]/gi, "").length + " pieces";
  return item.line.split(" ").length + " moves" + (item.kind === "mate" ? " + mate" : "");
}

type Props = {
  drill?: VisionDrill; skill: string | null; level: number; completed: string[]; guest: boolean;
  save: (answer: VisionAnswer) => void; saving: boolean; failed: boolean;
};

export default function Visualization({ drill, skill, level, completed, guest, save, saving, failed }: Props) {
  return <DrillCourse<VisionDrill> title="Visualization" home="/learn?tab=visualization"
    drills={visionDrills} skills={visionSkills} levels={visionLevels} icons={icons}
    drill={drill} skill={skill} level={level} completed={completed} guest={guest}
    sideLabel={item => item.side === "white" ? "White’s view" : "Black’s view"} detail={detail}
    preview={item => item.kind === "squares"
      ? <RecallBoard side={item.side} placed={item.coverage?.pieces ?? item.targets}/>
      : <Diagram fen={item.fen} side={item.side}/>}
    player={(next, home) => drill && <Player drill={drill} next={next} home={home}
      save={save} saving={saving} failed={failed}/>}/>;
}
