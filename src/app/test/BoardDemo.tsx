"use client";

import { useEffect, useMemo, useState } from "react";
import { Chess, SQUARES, type Square } from "chess.js";
import { Chessboard, defaultPieces, type PieceRenderObject } from "react-chessboard";
import { builtInSets } from "../components/chess/PieceArt";
import { piecesFor } from "../components/chess/ChapterPieces";
import { mobilePalettes } from "../components/chess/BoardSettings";
import { chapterThemes, palettes, themes } from "../themes";
import s from "./page.module.css";

const armies = [...builtInSets, ...chapterThemes];
const renderedSet = "Classic 3D";
const flatSets = [
  ["Fantasy", "Maurizio Monge", "MIT"],
  ["Spatial", "Maurizio Monge", "MIT"],
  ["Celtic", "Maurizio Monge", "MIT"],
  ["Chessnut", "Alexis Luengas", "Apache"],
  ["RhosGFX", "RhosGFX", "CC0"],
  ["Cburnett", "Colin M.L. Burnett", "GPL-2.0"],
  ["Merida", "Armando Hernandez Marroquin", "GPL-2.0"],
  ["Pirouetti", "pirouetti", "AGPL-3.0"],
] as const;
const lichessBoards = {
  "blue.png": "Blue", "blue2.jpg": "Blue 2", "blue3.jpg": "Blue 3",
  "blue-marble.jpg": "Blue Marble", "brown.png": "Brown", "canvas2.jpg": "Canvas",
  "green.png": "Green", "green-plastic.png": "Green Plastic", "grey.jpg": "Grey",
  "ic.png": "IC", "leather.jpg": "Leather", "maple.jpg": "Maple",
  "maple2.jpg": "Maple 2", "marble.jpg": "Marble", "metal.jpg": "Metal",
  "olive.jpg": "Olive", "pink-pyramid.png": "Pink Pyramid", "purple.png": "Purple",
  "purple-diag.png": "Purple Diagonal", "wood.jpg": "Wood", "wood2.jpg": "Wood 2",
  "wood3.jpg": "Wood 3", "wood4.jpg": "Wood 4",
};
const stauntonBoards = [
  "Black-White-Aluminium", "Brushed-Aluminium", "China-Blue", "China-Green",
  "China-Grey", "China-Scarlet", "China-Yellow", "Classic-Blue", "Glass",
  "Gold-Silver", "Green-Glass", "Jade", "Light-Wood", "Power-Coated",
  "Purple-Black", "Rosewood", "Wax", "Wood-Glass",
];

function boardTile(image: string, index: number, staunton: boolean) {
  const file = index % 8;
  const row = Math.floor(index / 8);
  if (!staunton) return {
    backgroundImage: `url("${image}")`, backgroundSize: "800% 800%",
    backgroundPosition: `${file * 100 / 7}% ${row * 100 / 7}%`,
  };
  // The 1024 × 958 renders have a 7px top margin and 128 × 116 tiles.
  // Sample inside each bevel. CSS positions use the image minus the viewport.
  return {
    backgroundImage: `url("${image}")`,
    backgroundSize: `${1024 * 100 / 124}% ${958 * 100 / 112}%`,
    backgroundPosition: `${(file * 128 + 2) * 100 / (1024 - 124)}% ${(row * 116 + 9) * 100 / (958 - 112)}%`,
  };
}
const stauntonSets = [
  { name: "Staunton Wood", folder: "Wood" },
  { name: "Staunton Glass", folder: "Glass" },
  { name: "Staunton Metal", folder: "Metal" },
  { name: "Modern Jade", folder: "ModernJade" },
  { name: "Experimental", folder: "Experimental" },
];
const names: Record<string, string> = { P: "pawn", R: "rook", N: "knight", B: "bishop", Q: "queen", K: "king" };
const heights: Record<string, number> = { P: 1, R: 1.1, N: 1.2, B: 1.2, Q: 1.32, K: 1.38 };

function Upload({ label, change }: { label: string; change: (url: string) => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return <label>{label}
    <input type="file" accept="image/*" onChange={event => {
      const file = event.target.files?.[0];
      const next = file ? URL.createObjectURL(file) : "";
      setUrl(next);
      change(next);
    }} />
  </label>;
}

export default function BoardDemo({ board, texture }: { board: readonly string[]; texture?: string }) {
  const boards: { name: string; board: readonly string[]; texture?: string }[] = [
    { name: "Current", board, texture },
    ...Object.entries({ ...palettes, "Violet (mobile)": mobilePalettes.Violet }).map(([name, board]) => ({ name, board })),
    ...themes, ...chapterThemes,
  ];
  const [surface, setSurface] = useState("Hearthwood");
  const [army, setArmy] = useState(renderedSet);
  const flat = flatSets.find(([name]) => name === army);
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [image, setImage] = useState("");
  const [version, setVersion] = useState(0);
  const [history, setHistory] = useState<string[]>([]);
  const [selected, select] = useState<Square>();
  const game = useMemo(() => {
    const chess = new Chess();
    history.forEach(move => chess.move(move));
    return chess;
  }, [history]);
  const theme = boards.find(item => item.name === surface) ?? boards[0];
  const stauntonBoard = surface.startsWith("staunton/");
  const lichessBoard = Object.hasOwn(lichessBoards, surface);
  let boardImage = image;
  if (!image && stauntonBoard) boardImage = `/images/board-demo/staunton/boards/${surface.slice(9)}.png`;
  if (!image && lichessBoard) boardImage = `/images/board-demo/lichess/boards/${surface}`;
  const pieces = useMemo(() => {
    const set = armies.find(item => item.name === army);
    const art = set ? piecesFor(set) : defaultPieces;
    const staunton = stauntonSets.find(item => item.name === army);
    const result: PieceRenderObject = {};
    for (const [code, render] of Object.entries(art)) {
      const rendered = (army === renderedSet || !!staunton) && !custom[code];
      let picture = custom[code];
      let height: string | undefined;
      if (picture) {
        height = `${90 * heights[code[1]]}%`;
      } else if (flat) {
        picture = `/images/board-demo/lichess/${army.toLowerCase()}/${code}.svg`;
      } else if (staunton) {
        picture = `/images/board-demo/staunton/${staunton.folder}/${code}.png`;
        // Staunton images share a 180 × 230 canvas with relative heights built in.
        height = "127.78%";
      } else if (rendered) {
        picture = `/images/board-demo/${code}.webp`;
        height = `${90 * heights[code[1]]}%`;
      }
      result[code] = props => (
        <div className={s.standing} data-rendered={rendered} style={{
          height,
          backgroundImage: picture ? `url("${picture}")` : undefined,
        }}>
          {!picture && render({ ...props, svgStyle: { width: "100%", height: "100%" } })}
        </div>
      );
    }
    return result;
  }, [army, custom, flat]);

  const targets = selected ? game.moves({ square: selected, verbose: true }).map(move => move.to) : [];
  const squareStyles = Object.fromEntries(SQUARES.map((square, index) => [square, {
    ...(boardImage && boardTile(boardImage, index, !image && stauntonBoard)),
    boxShadow: selected === square ? "inset 0 0 0 4px #ffbd32" :
      targets.includes(square) ? "inset 0 0 0 4px #16bf95" : undefined,
  }]));
  function move(from: string, to: string | null) {
    if (!to || game.isGameOver()) return false;
    const legal = game.moves({ square: from as Square, verbose: true })
      .find(m => m.to === to && (!m.promotion || m.promotion === "q"));
    if (!legal) return false;
    setHistory([...history, legal.san]);
    select(undefined);
    return true;
  }
  const side = game.turn() === "w" ? "White" : "Black";
  return <section id="board-demo" aria-labelledby="demo-title">
    <div className={s.heading}><div>
      <h2 id="demo-title"><span>03</span> 3D pieces</h2>
      <p>Drag or tap to play both sides. Pawns promote to queens.</p>
    </div></div>
    <div className={s.demo}>
      <div className={s.tabletop}>
        <Chessboard options={{
          id: "piece-demo", position: game.fen(), pieces, squareStyles, showNotation: false,
          boardStyle: { overflow: "visible" },
          lightSquareStyle: { backgroundColor: theme.board[0], backgroundImage: theme.texture },
          darkSquareStyle: { backgroundColor: theme.board[1], backgroundImage: theme.texture },
          onPieceDrop: ({ sourceSquare, targetSquare }) => move(sourceSquare, targetSquare),
          onSquareClick: ({ square }) => {
            if (selected && move(selected, square)) return;
            const cell = square as Square;
            select(selected !== cell && game.get(cell)?.color === game.turn() ? cell : undefined);
          },
        }} />
      </div>
      <div className={s.controls}>
        <strong aria-live="polite">{game.isCheckmate() ? "Checkmate · " + side + " loses" :
          game.isDraw() ? "Draw" : side + " to move" + (game.inCheck() ? " · Check" : "")}</strong>
        <div>
          <button disabled={!history.length} onClick={() => { setHistory(history.slice(0, -1)); select(undefined); }}>Undo</button>
          <button onClick={() => { setHistory([]); select(undefined); }}>New game</button>
        </div>
        <label>Pieces<select value={army} onChange={e => setArmy(e.target.value)}>
          <optgroup label="3D pieces">
            <option>{renderedSet}</option>
            {stauntonSets.map(item => <option key={item.folder}>{item.name}</option>)}
          </optgroup>
          <optgroup label="2D pieces · Lichess">
            {flatSets.map(([name, , license]) => <option key={name} value={name}>
              {name} · {license}{license.includes("GPL") ? "+" : ""}
            </option>)}
          </optgroup>
          <option>Standard</option>
          {armies.map(item => <option key={item.name}>{item.name}</option>)}
        </select></label>
        {flat && <small>{flat[0]} by {flat[1]} · <a href={`/images/board-demo/lichess/${flat[2]}.txt`} target="_blank" rel="noreferrer">License</a>
          {" · "}<a href="/images/board-demo/lichess/credits.txt" target="_blank" rel="noreferrer">Credits and SVG source</a>
        </small>}
        <label>Board<select disabled={!!image} value={surface} onChange={e => setSurface(e.target.value)}>
          <optgroup label="Lichess boards · AGPL-3.0+">
            {Object.entries(lichessBoards).map(([file, name]) => <option key={file} value={file}>{name}</option>)}
          </optgroup>
          <optgroup label="Staunton boards">
            {stauntonBoards.map(name => <option key={name} value={`staunton/${name}`}>{name.replaceAll("-", " ")}</option>)}
          </optgroup>
          {boards.map(item => <option key={item.name}>{item.name}</option>)}
        </select></label>
        {lichessBoard && !image && <small>Board by the lila authors and pirouetti ·{" "}
          <a href="/images/board-demo/lichess/AGPL-3.0.txt" target="_blank" rel="noreferrer">AGPL-3.0+</a>
          {" · "}<a href="/images/board-demo/lichess/boards/credits.txt" target="_blank" rel="noreferrer">Board sources</a>
        </small>}
        <details>
          <summary>Use your own images</summary>
          <p>Use a square board without borders and transparent pieces. Images stay on this device and override presets.</p>
          <button onClick={() => { setVersion(version + 1); setCustom({}); setImage(""); }}>Clear images</button>
          <div key={version} className={s.uploads}>
            <Upload label="Board" change={setImage} />
            {Object.keys(defaultPieces).map(code => <Upload key={code}
              label={(code[0] === "w" ? "White " : "Black ") + names[code[1]]}
              change={url => setCustom(prev => ({ ...prev, [code]: url }))} />)}
          </div>
        </details>
      </div>
    </div>
  </section>;
}
