"use client";

import { memo, useId } from "react";
import styles from "./Village.module.css";

export const states = ["Locked", "Continue", "Completed"] as const;
export type Status = (typeof states)[number];

// All SVG fragments below are local drawing commands. No puzzle or user text is interpolated.
function illustration(index: number, status: Status, id: string) {
  const won = status === "Completed",
    active = status === "Continue";
  const ink = "#2c1b30",
    gold = "#ffe596",
    light = status === "Locked" ? "#68718b" : "url(#lamp)";
  const path = (d: string, f: string, s = ink, w = 1.5) =>
    '<path d="' +
    d +
    '" fill="' +
    f +
    '" stroke="' +
    s +
    '" stroke-width="' +
    w +
    '"/>';
  const line = (d: string, s = ink, w = 1) => path(d, "none", s, w);
  const oval = (
    x: number,
    y: number,
    r: number,
    h: number,
    f: string,
    s = ink,
    w = 1.3,
  ) =>
    '<ellipse cx="' +
    x +
    '" cy="' +
    y +
    '" rx="' +
    r +
    '" ry="' +
    h +
    '" fill="' +
    f +
    '" stroke="' +
    s +
    '" stroke-width="' +
    w +
    '"/>';
  const dot = (x: number, y: number, r: number, f: string, s = "none") =>
    oval(x, y, r, r, f, s);
  const group = (t: string, a: string, c = "") =>
    '<g transform="' + t + '" class="' + c + '">' + a + "</g>";
  const at = (x: number, y: number, a: string, k = 1) =>
    group("translate(" + x + " " + y + ") scale(" + k + ")", a);
  const many = (n: number, fn: (i: number) => string) =>
    Array.from({ length: n }, (_, i) => fn(i)).join("");
  const paint = (n: string) => "url(#" + n + ")";
  const colors = {
    straw: ["#fff2ac", "#efa03f", "#983c22"],
    oak: ["#e0a363", "#9b5036", "#4d2630"],
    stone: ["#fffada", "#d9bfa6", "#8d7790"],
    pine: ["#97cf68", "#378263", "#154153"],
    red: ["#ff9060", "#c83f33", "#661d38"],
    slate: ["#7d889b", "#3d4159", "#1b2037"],
    blue: ["#83d7ff", "#3e74ca", "#272663"],
    copper: ["#8df2cc", "#329e95", "#245069"],
    brass: ["#fffaac", "#ffb936", "#ac5123"],
    pink: ["#fff2ed", "#ff94b4", "#ad3b70"],
    violet: ["#f3baff", "#9949e4", "#40175d"],
    reef: ["#ffe9bd", "#ff908c", "#bc3665"],
    jade: ["#c4fff5", "#27dbbf", "#155788"],
    flame: ["#ffff8b", "#ff7628", "#bb1435"],
    steel: ["#ffffff", "#a7bed5", "#536681"],
    ice: ["#f4fffe", "#67edf9", "#3573c7"],
    neon: ["#ffb9d7", "#ff3596", "#68207f"],
    leaf: ["#efffb1", "#93dc38", "#018e71"],
    marble: ["#ffffff", "#fff4d9", "#aea3d0"],
    lamp: ["#fffde1", "#ffdc6b", "#ff7730"],
  };
  const defs =
    "<defs>" +
    Object.entries(colors)
      .map(
        ([name, cs]) =>
          '<linearGradient id="' +
          name +
          '" x2="25%" y2="100%">' +
          cs
            .map(
              (c, i) => '<stop offset="' + i / 2 + '" stop-color="' + c + '"/>',
            )
            .join("") +
          "</linearGradient>",
      )
      .join("") +
    '<radialGradient id="aura"><stop stop-color="#fff4a5"/><stop offset="1" stop-color="#ffa129" stop-opacity="0"/></radialGradient></defs>';
  const [straw, oak, stone, pine, red, slate, blue, copper, brass, pink] =
    Object.keys(colors).map(paint);
  const star = path(
    "M0 -5 1 -1 4 0 1 1 0 5 -1 1 -4 0 -1 -1Z",
    "#fff7bd",
    "none",
  );
  const pawn =
    path("M-6 0Q-7 -3 -4 -4L-2 -10H2L4 -4Q7 -3 6 0Z", brass) +
    dot(0, -13, 4, brass, ink) +
    line("M-3 -9H3M-4 -3H4", gold, 1.6) +
    dot(-1, -14, 1.3, "white");
  const bush = (x: number, y: number, k = 1, f = pine) =>
    at(
      x,
      y,
      path(
        "M-12 0Q-16 -7 -9 -8Q-7 -17 0 -13Q6 -17 8 -9Q16 -9 12 0Q0 5 -12 0",
        f,
      ) + line("M-9 -5l3 -2 2 2M-3 -10l3 -1 2 2M4 -6l2 -1", "#fff7be", 1.2),
      k,
    );
  const tree = (x: number, y: number, k: number) =>
    at(
      x,
      y,
      line("M0 0V-19", ink, 4) +
        many(3, (i) =>
          at(
            0,
            -6 - i * 9,
            path("M-12 0Q-6 -7 0 -22Q6 -7 12 0L4 -2 0 2 -5 -1Z", pine) +
              line("M-7 -5 -1 -16", "#b3d783"),
            1 - i * 0.15,
          ),
        ),
      k,
    );
  const roundWindow = (x: number, y: number, r: number) =>
    dot(x, y, r + 1.7, oak, ink) +
    dot(x, y, r, light, ink) +
    at(x, y, line("M-6 0H6M0 -6V6", ink, 1.4), r / 6);
  const door = (x: number, y: number, k = 1) =>
    at(
      x,
      y,
      path("M-11 0V-18A11 11 0 0 1 11 -18V0Z", ink, "#dda266", 2) +
        path("M-9 0V-17A9 9 0 0 1 9 -17V0Z", active ? light : oak) +
        line(
          "M-4 -24V0M1 -25V0M6 -22V0M-9 -17H-3M-9 -5H-3",
          active ? gold : "#522733",
          1.3,
        ) +
        dot(5, -11, 1.6, gold, ink),
      k,
    );
  const steps = (x: number, y: number) =>
    at(
      x,
      y,
      path("M-11 -3 12 -2 17 2 11 5 16 7 8 10 -23 6 -17 2Z", stone) +
        line("M-17 2 11 5M-13 -1 15 2", "#745465"),
    );
  const chimney =
    path("M-6 0V-30H6V0", stone) +
    path("M-8 -32H8V-26H-8Z", red) +
    line("M0 -22H6M-6 -15H0M2 -10H6", "#976670", 2);
  const violet = paint("violet"),
    reef = paint("reef"),
    flame = paint("flame"),
    jade = paint("jade");
  const mirror = (art: string) =>
    art + group("translate(144 0) scale(-1 1)", art);
  const lancet = (x: number, y: number, k: number, f = light) =>
    at(
      x,
      y,
      path("M-5 0V-10Q-5 -15 0 -20Q5 -15 5 -10V0Z", f, ink, 2) +
        line("M0 -18V0M-5 -8H5", ink, 1.3) +
        line("M-6 1H6", gold, 1.5),
      k,
    );
  const jewel = (x: number, y: number, k: number, f: string) =>
    at(
      x,
      y,
      path("M0 -8 5 0 0 8 -5 0Z", f) + line("M-3 0 0 -5 0 3", "white", 1.2),
      k,
    );
  function elderwood() {
    const pod =
      path("M-14 0Q-18 -8 -12 -23H12Q18 -9 14 0Z", oak) +
      lancet(0, -3, 0.9) +
      path(
        "M-22 -19Q-5 -25 0 -43Q7 -27 21 -20Q15 -13 0 -20Q-12 -13 -22 -19",
        jade,
      ) +
      line("M-16 -20Q-6 -23 0 -35L9 -21M-17 0Q0 5 17 0", gold, 1.6);
    return (
      bush(36, 49, 1.8) +
      bush(108, 45, 1.7) +
      path(
        "M17 92Q54 77 51 61L23 38 46 44 60 49 55 18 78 22 77 48Q99 46 114 29Q115 49 89 62Q86 83 117 92L89 90 79 98 49 94 41 88Z",
        oak,
      ) +
      line(
        "M31 88Q73 73 46 51M99 89Q76 77 84 55L101 44M64 51Q60 69 46 80",
        "#683339",
        2.3,
      ) +
      many(6, (i) =>
        bush(
          24 + 18 * i,
          35 - 14 * Math.sin(i * 0.63),
          1.35,
          won ? jade : pine,
        ),
      ) +
      at(35, 64, pod, 0.78) +
      at(99, 58, pod, 0.84) +
      at(66, 49, pod, 1.06) +
      line("M35 66Q56 72 99 59M46 49Q69 58 87 48", ink, 5) +
      line("M35 65Q56 71 99 58M46 48Q69 57 87 47", gold, 2) +
      many(7, (i) =>
        at(
          89 + 9 * Math.sin(i * 0.62),
          66 + i * 4,
          line("M-7 0H6", ink, 4) + line("M-6 -1H5", "#ffce87", 2),
        ),
      ) +
      door(61, 94, 0.95) +
      steps(61, 94) +
      bush(35, 92, 0.9) +
      bush(108, 93, 0.75) +
      many(6, (i) =>
        at(
          20 + i * 18,
          36 - 14 * Math.sin(i * 0.63),
          line("M0 0v7", "#476454") + jewel(0, 8, 0.52, jade),
        ),
      ) +
      (won
        ? at(
            66,
            14,
            path("M-12 0 -15 -9 -6 -5 0 -13 6 -5 15 -9 12 0Z", brass) +
              jewel(0, -4, 0.75, jade),
          )
        : "")
    );
  }
  function observatory() {
    const flask =
      path("M-3 -17V-11Q-13 1 0 2Q13 1 3 -11V-17Z", jade) +
      line("M-4 -17H4", gold, 3) +
      dot(-2, -5, 1.6, "white");
    return (
      path("M24 88 36 64 28 38 74 32 85 65 97 89 64 97Z", violet) +
      path("M60 92 65 46 76 42 85 65 97 89Z", slate) +
      many(4, (i) => line("M34 " + (52 + i * 8) + "l41 -4", "#331d53", 1.4)) +
      path("M22 46Q13 17 40 10Q61 4 76 30L83 39Z", copper) +
      line(
        "M28 44Q23 22 40 10Q56 17 59 40M22 33 68 24M18 46 85 38",
        "#ffcc68",
        2.6,
      ) +
      at(
        54,
        36,
        group(
          "rotate(-23)",
          path("M-9 -4H18V4H-9Z", brass) +
            path("M9 -6 45 -10V10L9 6Z", oak) +
            line("M13 -6V6M22 -7V7M38 -9V9", gold, 3) +
            oval(46, 0, 5, 12, brass) +
            oval(47, 0, 3, 9, blue) +
            dot(47, -4, 1.7, "white"),
        ),
      ) +
      roundWindow(48, 56, 7) +
      lancet(70, 64, 0.73) +
      line("M81 49H93V73Q93 79 102 79H109V61", ink, 6) +
      line("M81 49H93V73Q93 79 102 79H109V61", gold, 3) +
      at(108, 65, flask, 1.3) +
      at(96, 89, flask) +
      at(111, 90, flask, 0.8) +
      door(53, 94, 0.94) +
      steps(53, 94) +
      bush(27, 92, 0.7) +
      at(
        23,
        70,
        group(
          "rotate(-18)",
          path("M-10 -5 0 -2 10 -5V4L0 7 -10 4Z", stone) +
            line("M0 -2V6M-7 -1l4 1M3 0l4 -1", "#89456b"),
        ),
      ) +
      (won
        ? at(
            107,
            38,
            group(
              "",
              oval(0, 0, 13, 5, "none", gold, 1.7) +
                jewel(0, 0, 1.55, flame) +
                at(6, -8, star),
              "float",
            ),
          )
        : "")
    );
  }
  function coral() {
    const branch =
      "M0 0Q-8 -16 -4 -34M-5 -13Q-15 -15 -15 -25M-5 -22Q6 -24 5 -39M-4 -30L-10 -37";
    const shell =
      path(
        "M-9 0Q-36 -13 -29 -29Q-26 -34 -20 -32Q-16 -44 -8 -40Q0 -50 8 -40Q18 -44 20 -32Q34 -33 29 -20L9 0Z",
        reef,
      ) +
      many(5, (i) =>
        line(
          "M0 0L" + (i - 2) * 10 + " " + (-43 + Math.abs(i - 2) * 6),
          "#fff1d2",
          1.65,
        ),
      );
    return (
      mirror(
        at(
          30,
          87,
          line(branch, ink, 7) +
            line(branch, "#ff726b", 4) +
            line(branch, "#ffb285", 1),
        ) +
          at(41, 77, shell, 0.72) +
          oval(40, 75, 14, 17, copper) +
          roundWindow(40, 73, 7),
      ) +
      path("M46 91V51H98V91Q72 102 46 91", jade) +
      at(72, 61, shell, 1.15) +
      oval(72, 59, 26, 6, brass) +
      many(7, (i) =>
        dot(51 + i * 7, 61 + 3 * Math.sin(i * 0.52), 3, stone, ink),
      ) +
      mirror(
        lancet(52, 85, 0.85) +
          bush(32, 92, 0.87, reef) +
          at(19, 94, shell, 0.36) +
          dot(25, 38, 4, "#b3ffff65", "#49b6c7") +
          dot(18, 29, 2, "#aafcff", "#49b6c7"),
      ) +
      door(72, 95, 1.03) +
      steps(72, 95) +
      (won
        ? at(
            72,
            38,
            group(
              "",
              dot(0, 0, 12, stone, ink) +
                dot(-3, -4, 5, "#fff") +
                at(6, -9, star, 1.4),
              "float",
            ),
          )
        : jewel(72, 48, 0.92, copper))
    );
  }
  function coven() {
    const tower =
      path("M-10 0 -8 -43H8L10 0Z", slate) +
      path("M-14 -40Q-4 -53 0 -81Q5 -49 14 -40L0 -36Z", violet) +
      line("M0 -67 -5 -44M-11 -40 0 -37 11 -40", "#deacff", 1.5) +
      lancet(0, -10, 1.1, violet) +
      jewel(0, -77, 0.54, violet);
    return (
      mirror(at(23, 88, tower, 0.68) + at(42, 88, tower, 1.02)) +
      path("M41 91 45 56 72 29 99 56 103 91 72 97Z", slate) +
      line("M40 59 72 27 104 59", ink, 6) +
      line("M40 59 72 27 104 59", "#ac7ef5", 2) +
      mirror(
        lancet(52, 83, 1.14, violet) +
          path("M15 91 12 79 27 86 30 70 35 93Z", violet),
      ) +
      dot(72, 52, 10, violet, ink) +
      at(
        72,
        52,
        many(4, (i) =>
          group("rotate(" + i * 45 + ")", line("M0 -10V10", ink, 1.3)),
        ) + dot(0, 0, 3, "#ffd8ff"),
      ) +
      door(72, 95, 1.02) +
      steps(72, 95) +
      mirror(
        many(won ? 3 : 10, (i) =>
          at(
            20 + 5 * i,
            60 + Math.sin(i * 0.17) * 17 + (won ? i * 6 : 0),
            group(
              "rotate(32)",
              oval(0, 0, 4, 2, "none", ink, 3) +
                oval(0, 0, 4, 2, "none", "#cad0f0", 1.15),
            ),
          ),
        ),
      ) +
      at(
        72,
        17,
        group(
          "",
          dot(0, 0, 12, won ? violet : slate, ink) +
            line(
              "M0 -9 8 5H-8Z M0 9 8 -5H-8Z",
              won ? "#fff8ed" : "#bc88f1",
              1.4,
            ) +
            dot(0, 0, 2, gold),
          won ? "spin" : "",
        ),
      )
    );
  }
  function pharaoh() {
    const guardian =
      path(
        "M-10 0 -7 -12 -10 -24 -5 -32 0 -25 7 -31 10 -22 6 -11 11 0Z",
        blue,
      ) +
      path("M-7 -22 0 -26 7 -22 3 -14H-3Z", slate) +
      line("M-6 -21 -2 -20M6 -21 2 -20M-6 -12Q0 -7 6 -12M-8 -6H8", gold, 2) +
      jewel(0, -25, 0.46, brass);
    return (
      at(
        67,
        won ? 16 : 29,
        group(
          "",
          dot(0, 0, 13, brass, ink) +
            dot(0, 0, 9, flame, "#fff7a7") +
            at(-3, -3, star),
          won ? "float" : "",
        ),
      ) +
      many(5, (i) =>
        at(
          66,
          38 + i * 12,
          group(
            "scale(" + (1 + i * 0.62) + " 1)",
            path("M-16 0 -12 -14H9L16 -3 6 3Z", straw, ink, 0.9) +
              path("M6 3 5 -11 9 -13 16 -3Z", oak, ink, 0.65) +
              line("M-15 -2 6 0 15 -5", "#644137", 2) +
              line("M-13 -5 5 -3", "#fff5ac", 1.4),
          ),
        ),
      ) +
      path("M42 94 47 57 88 60 94 94Z", brass) +
      path("M44 54 93 57 89 64 48 61Z", blue) +
      many(2, (i) =>
        at(
          51 + i * 33,
          66,
          line("M0 0V23", blue, 6) +
            many(3, (j) =>
              at(0, 4 + 7 * j, line("M-2 -2 2 0 -2 2", gold, 1.2)),
            ),
        ),
      ) +
      at(68, 59, oval(0, 0, 6, 3, stone) + dot(0, 0, 2, ink)) +
      door(68, 95, 1.1) +
      steps(68, 95) +
      mirror(at(28, 93, guardian))
    );
  }
  function dragon() {
    const wing =
      path("M53 79Q28 57 8 65Q16 50 9 34Q29 45 30 19Q47 43 48 65Z", red) +
      line("M9 64Q30 43 30 22M11 35 37 53 48 71", ink, 2.7) +
      line("M32 28 41 46", "#ffb95a", 1.5);
    const horn =
      path("M41 57Q16 46 20 12Q25 29 48 38Z", stone) +
      line("M26 38 34 31M32 45 42 36", "#9b644f", 1.6);
    return (
      mirror(
        wing +
          path("M14 89 21 58 26 70 39 48 55 88Z", slate) +
          line("M19 88 27 74 31 82 41 68", "#ff5927", 2),
      ) +
      path(
        "M36 89V45L53 31 56 16 64 23 72 3 80 23 88 16 91 31 108 45V89L72 97Z",
        slate,
      ) +
      mirror(
        horn + path("M31 88 43 60 54 87Z", slate) + lancet(43, 84, 0.74, flame),
      ) +
      many(3, (i) =>
        at(
          72,
          22 + i * 8,
          path("M-12 0 0 -6 12 0 0 9Z", red) +
            line("M-9 0 0 6 9 0", "#ffb550", 1.2),
        ),
      ) +
      path("M37 41 59 46 72 53 85 46 107 41 94 68 89 94H55L50 68Z", red) +
      mirror(
        path("M43 49 64 58 57 62 50 60Z", won ? "#fff58b" : slate) +
          line("M54 55 56 60", ink, 2) +
          path("M37 60 51 66 47 79Z", oak),
      ) +
      path("M50 94Q48 64 72 64Q96 64 94 94Z", ink) +
      door(72, 95, 0.92) +
      mirror(
        path("M54 72 63 68 60 84Z", stone) +
          path("M49 96 42 92 49 84 54 92 62 89Z", flame),
      ) +
      path("M59 67 65 57H79L85 67 72 72Z", red) +
      mirror(dot(66, 65, 2, ink)) +
      steps(72, 96) +
      (won
        ? at(
            72,
            14,
            group(
              "",
              path("M0 14Q-12 10 -5 0L-2 4 3 -11Q14 7 0 14Z", flame) +
                jewel(1, 5, 0.67, brass),
              "float",
            ),
          )
        : "")
    );
  }

  const steel = paint("steel"),
    ice = paint("ice"),
    neon = paint("neon"),
    leaf = paint("leaf");
  const cyan = "#7ffafa",
    snow = "#f6ffff";
  const pipe3 = (d: string, c: string, w = 5) =>
    line(d, ink, w + 2) + line(d, c, w);
  const bolts = (x: number, y: number, n: number, gap: number) =>
    many(n, (i) => dot(x + gap * i, y, 1.25, snow, ink));
  function foundry() {
    const stack =
      path("M-10 0 -7 -43H7L10 0Z", steel) +
      many(3, (i) =>
        at(
          0,
          -39 + i * 12,
          path("M-10 -3H10V2H-10Z", slate) + line("M-8 -2H7", "#b7cad3"),
        ),
      ) +
      path("M-10 -45H10L7 -39H-7Z", red);
    const furnace =
      path("M-16 0V-17A16 16 0 0 1 16 -17V0Z", ink, "#d8985d", 2) +
      path(
        "M-13 -2V-17A13 13 0 0 1 13 -17V-2Z",
        active || won ? flame : slate,
      ) +
      (won
        ? path(
            "M-10 -3Q-14 -15 -6 -22L-5 -13 2 -30 5 -15 9 -20Q15 -7 8 -3Z",
            gold,
            "none",
          ) + path("M-5 -3 2 -17 5 -3Z", snow, "none")
        : "") +
      line("M-8 -25V-2M0 -29V-2M8 -25V-2M-13 -14H13", ink, 2.5);
    return (
      at(37, 60, stack, 1.14) +
      at(62, 59, stack, 0.88) +
      at(101, 64, stack, 1.08) +
      pipe3("M17 81V52Q17 45 24 45H86V27", "#b5764e", 6) +
      path("M21 87V54L44 41 44 54 67 39 67 55 98 38 117 47V86L81 96Z", slate) +
      path("M21 87V55L89 58V95Z", steel) +
      path("M89 58 117 47V86L89 95Z", slate) +
      many(3, (i) =>
        line("M95 " + (64 + i * 7) + "l15 -6", won ? "#ff8b34" : "#8192a5", 3),
      ) +
      path("M44 92V48L58 35H79L93 48V95Z", slate) +
      path("M40 54 56 34H81L97 54Z", steel) +
      bolts(49, 51, 5, 10) +
      path("M55 46 60 38H77L82 46Z", ink) +
      line("M61 43H76", won ? "#ffa533" : "#918890", 3) +
      at(68, 94, furnace) +
      steps(68, 95) +
      at(
        33,
        71,
        dot(0, 0, 11, steel, ink) +
          dot(0, 0, 7, ink) +
          group(
            "",
            many(6, (i) =>
              group(
                "rotate(" + i * 60 + ")",
                path("M0 0 0 -7 4 -5Z", stone, ink, 0.6),
              ),
            ),
            won ? "spin" : "",
          ) +
          dot(0, 0, 2, brass, ink),
      ) +
      many(4, (i) => line("M" + (23 + i * 5) + " 84l2 -3", gold, 2.6)) +
      (won
        ? many(6, (i) => dot(55 + i * 5, 29 - ((i * 7) % 20), 1.6, flame))
        : "")
    );
  }
  function colossus() {
    const leg =
      path("M-7 -21 8 -21 12 -9 8 0H-10L-10 -7 -3 -10Z", oak) +
      dot(0, -16, 8, brass, ink) +
      dot(0, -16, 4, slate, ink) +
      dot(0, -16, 2, won ? cyan : gold) +
      line("M-6 -4H8", "#ffe888", 2);
    const cabin =
      path("M-12 0V-20H12V0Z", oak) +
      path("M-16 -17 -9 -27H9L16 -17Z", copper) +
      line("M-14 -17H14", gold, 2) +
      roundWindow(0, -9, 5);
    return (
      at(104, 91, leg, 0.87) +
      at(41, 88, leg, 0.85) +
      path(
        "M35 70Q40 23 83 30Q113 32 124 65L135 70 115 73Q99 90 46 82Z",
        copper,
      ) +
      many(4, (i) =>
        at(
          49 + i * 19,
          57 + Math.abs(1.5 - i) * 6,
          path("M-12 -6 0 -14 12 -6 10 6 0 11 -11 6Z", pine, "#674832", 2),
        ),
      ) +
      at(57, 47, cabin, 0.93) +
      at(80, 38, cabin, 1.18) +
      at(104, 51, cabin, 0.86) +
      pipe3("M42 51Q79 40 119 53", "#cf8740", 3) +
      at(
        96,
        25,
        group(
          "",
          many(4, (i) =>
            group(
              "rotate(" + i * 90 + ")",
              path("M0 0 0 -21 7 -19 4 -7Z", stone, ink, 1.1),
            ),
          ),
          won ? "spin" : "",
        ) + dot(0, 0, 3, brass, ink),
        0.85,
      ) +
      path("M29 61Q63 72 121 61L119 71Q66 82 30 69Z", brass) +
      bolts(43, 70, 6, 13) +
      path("M41 73Q28 75 20 72L10 68 11 55 22 47 34 51 41 64Z", copper) +
      path("M11 60 20 65 13 71 6 65Z", brass) +
      dot(24, 57, 5, ink) +
      dot(23, 56, 3, won ? cyan : light) +
      line("M16 69 28 68", ink, 1.6) +
      at(44, 95, leg, 1.1) +
      at(104, 96, leg, 1.05) +
      path("M59 88 61 56 71 47H82L91 57V89Z", oak) +
      door(75, 90, 1.04) +
      steps(75, 92)
    );
  }
  function ronin() {
    const sign =
      path("M-7 0V-31H7V0Z", ink, "#ff59b3", 1.8) +
      line(
        "M-4 -25H4L0 -21 -4 -17H4M0 -14V-5M-4 -11H4M-4 -6 4 -10",
        cyan,
        1.35,
      );
    const level =
      path("M-31 0V-19L9 -24 32 -18V-2L9 5Z", slate) +
      path("M9 5V-24L32 -18V-2Z", violet) +
      many(5, (i) =>
        line("M" + (-25 + i * 7) + " -14v7", i % 2 ? cyan : "#ff76cf", 3.2),
      ) +
      pipe3("M-35 -1 9 4 35 -3", cyan, 1.7) +
      pipe3("M-34 -19 10 -25 34 -18", "#ff60bd", 1.7);
    return (
      pipe3("M54 43V9M64 46V17M91 67V20", "#776f96", 2) +
      dot(54, 8, 2, "#ff4285", ink) +
      path("M32 85V43L91 38 112 51V88L70 97Z", slate) +
      at(65, 39, level, 0.72) +
      at(77, 58, level, 0.94) +
      at(60, 78, level, 1.07) +
      at(35, 69, sign) +
      at(103, 82, sign, 0.75) +
      path("M20 87 45 79 122 85 99 96 52 97Z", slate) +
      pipe3("M48 90V69L76 72V94", "#fa54bb", 2.2) +
      path("M52 90V74L72 76V93Z", active ? light : blue) +
      line("M62 75V92M54 79 70 81", ink, 1.8) +
      steps(62, 94) +
      at(
        107,
        37,
        group(
          "",
          path("M-16 1 -10 -2 -4 -9H6L11 -4 17 -2 14 3 0 6Z", neon) +
            path("M-9 -3 -4 -8H5L8 -4Z", ice) +
            line("M-11 2 1 5 11 3", cyan, 2),
          "float",
        ),
        0.86,
      ) +
      (won
        ? at(
            77,
            14,
            group(
              "",
              dot(0, 0, 11, ink, cyan) +
                path("M-6 6 -2 -2 -4 -6 3 -4 7 1 2 2 5 6Z", neon, cyan, 1),
              "float",
            ),
          )
        : "")
    );
  }
  function helix() {
    const pod =
      path("M0 1Q-27 -14 -3 -43Q18 -31 13 -14Q11 -4 0 1Z", leaf) +
      path("M0 -7Q-16 -14 -2 -34Q14 -19 0 -7Z", active ? light : jade) +
      line("M-4 -11Q-9 -18 -3 -27", snow, 1.8) +
      dot(3, -17, 2.2, snow);
    const blossom =
      many(5, (i) =>
        group("rotate(" + 72 * i + ")", oval(0, -5, 3, 6, pink, ink, 0.9)),
      ) + dot(0, 0, 3, gold, ink);
    return (
      mirror(
        path("M17 93Q40 85 14 53Q40 55 42 80L54 61 62 93Z", pine) +
          line("M23 63Q34 76 33 91", "#cff997", 1.6),
      ) +
      path("M46 91Q40 71 62 50L51 24 76 7 93 28 82 47Q108 71 98 94Z", copper) +
      many(9, (i) =>
        oval(
          72,
          16 + i * 8,
          8 + 11 * Math.abs(Math.cos(i * 0.74)),
          3,
          ice,
          ink,
          1,
        ),
      ) +
      mirror(
        pipe3("M52 90C35 54 110 40 84 10", "#f3f5c8", 6) +
          line("M52 88C36 54 105 42 86 13", "#80e950", 2),
      ) +
      path("M44 93Q45 76 72 60Q99 76 100 93Z", leaf) +
      door(72, 95, 1.04) +
      steps(72, 96) +
      at(35, 82, pod, 1.02) +
      at(109, 79, pod, 1.13) +
      at(72, 37, pod, 0.79) +
      mirror(bush(30, 94, 0.8, leaf) + bush(47, 95, 0.65, pine)) +
      (won
        ? at(72, 14, blossom, 1.13) +
          at(32, 41, blossom, 0.79) +
          at(106, 33, blossom, 0.88) +
          at(43, 87, blossom, 0.65)
        : "")
    );
  }
  function vanguard() {
    const wing =
      path("M60 81 35 72 10 30 40 43 56 56Z", steel) +
      path("M53 64 26 52 7 21 41 39Z", red) +
      path("M42 43 15 29 23 38 46 51Z", ice) +
      path("M20 55 51 69 56 79 32 71Z", blue) +
      line("M33 65 48 72", cyan, 2);
    const pad =
      path("M-11 0 -8 -17H8L11 0Z", steel) +
      oval(0, -15, 16, 5, slate) +
      oval(0, -17, 16, 5, ice) +
      line("M-6 -19V-15M6 -19V-15M-6 -17H6", blue, 2);
    return (
      (won
        ? path("M68 30 58 3H86L76 30Z", "#89ecff62", "none") +
          line("M72 4V26", cyan, 3) +
          at(72, 8, star, 1.5)
        : "") +
      mirror(wing) +
      path("M42 89 50 36 72 12 94 36 102 89 72 98Z", steel) +
      path("M52 86V38L72 22 92 38V86L72 93Z", blue) +
      mirror(
        path("M24 87 32 58 54 66 56 94Z", slate) +
          many(3, (i) => line("M34 " + (68 + i * 6) + "l15 4", cyan, 2)) +
          at(25, 90, pad, 0.9),
      ) +
      door(72, 96, 1.1) +
      steps(72, 96) +
      path("M42 33 72 22 102 33 96 54 72 75 48 54Z", steel) +
      path("M48 36 72 28 96 36 91 52 72 68 53 52Z", red) +
      dot(72, 46, 15, slate, ink) +
      dot(72, 46, 12, won ? ice : blue, cyan) +
      path("M74 29 60 49 70 48 66 63 85 41 75 42 81 29Z", brass, ink, 1.8) +
      line("M74 32 64 47 72 46", snow, 1.5)
    );
  }
  function singularity() {
    const room =
      path("M-14 -9 2 -16 15 -10 15 9 -1 16 -14 9Z", steel) +
      path("M-14 -9 2 -16 15 -10 -1 -3Z", snow) +
      path("M-1 -3 15 -10 15 9 -1 16Z", blue) +
      line("M-11 -1 -4 2M3 7 12 3", cyan, 2) +
      dot(-8, 6, 1.8, ink);
    const orbit =
      oval(0, 0, 50, 13, "none", ink, 4) +
      oval(0, 0, 50, 13, "none", cyan, 1.7);
    return (
      mirror(
        pipe3("M28 82 42 51 65 21", cyan, 2) +
          pipe3("M27 47 50 74 72 73", "#8887ff", 2),
      ) +
      path("M22 89 47 74 97 74 122 89 73 101Z", steel) +
      path("M34 88 51 78H93L110 88 72 96Z", slate) +
      oval(72, 87, 29, 7, blue, cyan, 2) +
      at(72, 46, group("rotate(-26)", orbit) + group("rotate(26)", orbit)) +
      many(5, (i) => {
        const theta = ((i * 60 - 210) * Math.PI) / 180;
        const offset = won ? 0 : [3, -4, 1, 5, -3][i];
        return at(
          72 + 44 * Math.cos(theta),
          46 + 32 * Math.sin(theta) + offset,
          group("rotate(" + (won ? 0 : offset * 3) + ")", room),
          0.77,
        );
      }) +
      at(
        72,
        46,
        group(
          "",
          dot(0, 0, 24, steel, ink) +
            dot(0, 0, 20, "#101327", ink) +
            dot(0, 0, 17, slate, cyan) +
            dot(0, 0, 14, "#090e22") +
            many(8, (i) =>
              group("rotate(" + 45 * i + ")", line("M0 -20V-23", ink, 1.8)),
            ) +
            group(
              "",
              many(3, (i) =>
                group(
                  "rotate(" + 120 * i + ")",
                  path("M-9 -5 0 -12 9 -5 0 -7Z", won ? gold : cyan, "none"),
                ),
              ),
              won ? "spin" : "",
            ) +
            dot(0, 0, 5, won ? brass : ice) +
            dot(-1, -1, 1.8, snow),
          won ? "" : "float",
        ),
      ) +
      path("M50 91 54 76 72 69 90 76 94 91 72 97Z", steel) +
      path("M60 93 62 79 72 75 82 79 84 93Z", active ? light : blue) +
      line("M72 76V93", ink, 1.4) +
      steps(72, 95)
    );
  }

  // Chapter IV. Floating structures draw their own foundations.
  const ring = (rx: number, ry: number, angle: number, c: string, w = 2) =>
    group(
      "rotate(" + angle + ")",
      oval(0, 0, rx, ry, "none", ink, w + 2) + oval(0, 0, rx, ry, "none", c, w),
    );
  const arch = (x: number, y: number, k: number, c: string) =>
    at(
      x,
      y,
      path("M-13 0V-17Q-13 -27 0 -35Q13 -27 13 -17V0Z", c) + door(0, 0, 0.88),
      k,
    );
  function monastery() {
    const island =
      path("M-33 0 -26 11 -15 10 -7 20 0 16 9 22 15 11 25 10 33 0Z", slate) +
      path("M-33 0 -12 -8 20 -6 33 0 0 6Z", pine) +
      line("M-14 5 -7 16M12 5 9 15", "#bca394", 1.6);
    const shrine =
      path("M-19 0V-19H19V0Z", stone) +
      many(5, (i) => line("M" + (i * 8 - 16) + " 0v-19", "#972e31", 3)) +
      path(
        "M-30 -22Q-16 -18 -6 -34H6Q17 -18 30 -22Q25 -13 0 -15Q-25 -13 -30 -22Z",
        brass,
      ) +
      line("M-23 -19Q0 -15 23 -19M-6 -32H6", gold, 2) +
      line("M-22 0H22", ink, 4);
    const bell =
      path("M-7 0Q-3 -4 -4 -9Q0 -16 4 -9Q3 -4 7 0Z", brass) +
      dot(0, 1, 2, brass, ink);
    return (
      mirror(
        at(
          22,
          won ? 55 : 68,
          group(
            "",
            island + at(0, -2, shrine, 0.87) + at(0, -3, bell, 0.86),
            won ? "float" : "",
          ),
          0.5,
        ) +
          line(won ? "M21 53Q35 80 51 78" : "M21 66Q35 84 51 78", ink, 3) +
          at(
            23,
            85,
            oval(0, 0, 12, 4, snow, "#b3c4e1") +
              oval(2, -3, 7, 4, snow, "none"),
          ),
      ) +
      at(72, 84, island, 1.15) +
      mirror(
        path("M44 84 52 85 49 103 46 97 44 101Z", ice, "#5793b4", 1) +
          line("M47 86V94", snow),
      ) +
      at(72, 43, shrine, 0.82) +
      at(72, 60, shrine, 1.12) +
      at(72, 85, shrine, 1.39) +
      at(72, 42, bell) +
      arch(72, 86, 0.94, red) +
      steps(72, 87) +
      line("M72 6V16", ink, 2) +
      dot(72, 7, 3, brass, ink) +
      (won
        ? mirror(
            at(16, 91, group("", island, "float"), 0.32) + at(29, 19, star),
          )
        : "")
    );
  }
  function glacier() {
    const shard =
      path("M-10 0 -13 -34 0 -60 13 -34 10 0Z", ice) +
      path("M0 -60 13 -34 1 -28 -13 -34Z", steel) +
      path("M1 -28 13 -34 10 0 0 0Z", blue, ink, 0.85) +
      line("M-9 -27 -6 -4M-9 -35 0 -53 0 -33", snow, 1.45);
    return (
      mirror(
        at(28, 87, group("rotate(-14)", shard), 0.8) +
          at(46, 84, shard, 1.1) +
          at(41, 80, lancet(0, 0, 1.2, ice)),
      ) +
      at(72, 84, shard, 1.26) +
      mirror(
        path("M20 83 56 55 72 70 72 96 24 91Z", blue) +
          line("M25 82 55 60", snow, 2) +
          at(27, 92, shard, 0.49) +
          at(42, 94, shard, 0.65),
      ) +
      path("M47 93 52 58 72 35 92 58 97 93Z", steel) +
      path("M51 91 56 60 72 41 88 60 93 91Z", blue) +
      jewel(72, 55, 1.44, ice) +
      arch(72, 95, 1.04, ice) +
      steps(72, 95) +
      mirror(path("M8 87 26 82 45 90 39 96 20 94Z", steel) + at(43, 36, star)) +
      (won
        ? at(
            72,
            26,
            path("M-17 -17 -8 -10 0 -23 8 -10 17 -17 12 0H-12Z", ice) +
              line("M-12 -4H12", snow, 2) +
              jewel(0, -8, 1.15, violet) +
              at(15, -16, star),
          )
        : "")
    );
  }
  function labyrinth() {
    const portal =
      path("M-14 0V-28L0 -40 14 -28V0Z", violet) +
      path("M-10 -2V-26L0 -35 10 -26V-2Z", steel) +
      path("M-7 -4V-23L0 -30 7 -23V-4Z", won ? ice : violet) +
      line("M-6 -14 6 -23M-3 -11 6 -18", snow, 1.6);
    const stairs = many(6, (i) =>
      at(i * 5, -i * 4, path("M0 0 9 -3 16 0 7 4V8L0 5Z", steel, ink, 1)),
    );
    return (
      mirror(
        at(33, 30, group("scale(1 -1)", portal), 0.72) +
          at(34, 31, group("scale(1 -1)", stairs), 0.93),
      ) +
      at(72, 49, portal, 1.1) +
      path("M24 68 72 44 120 68 72 92Z", violet) +
      path("M42 68 72 52 102 68 72 81Z", ink) +
      mirror(
        at(33, 75, stairs) +
          at(35, 76, portal, 0.88) +
          at(38, 95, stairs, 0.87) +
          at(18, 43, group(won ? "" : "rotate(-25)", jewel(0, 0, 1.25, ice))) +
          at(47, 17, group(won ? "" : "rotate(32)", jewel(0, 0, 0.93, violet))),
      ) +
      at(72, 96, portal, 1.09) +
      door(72, 94, 0.88) +
      steps(72, 95) +
      at(
        72,
        42,
        group(
          "",
          ring(15, 15, 0, won ? gold : cyan, 1.3) +
            jewel(0, 0, 1.36, won ? brass : ice),
          won ? "spin" : "float",
        ),
      )
    );
  }
  function chronos() {
    const dial =
      dot(0, 0, 38, brass, ink) +
      dot(0, 0, 33, blue, ink) +
      many(24, (i) =>
        group(
          "rotate(" + 15 * i + ")",
          line(i % 2 ? "M0 -31V-29" : "M0 -32V-26", gold, i % 2 ? 1 : 2.5),
        ),
      ) +
      dot(0, 0, 24, slate, ink);
    const pillar =
      path("M-9 0 -7 -32H7L9 0Z", stone) +
      line("M-4 -28V-4M3 -28V-4", "#a17053", 1.5) +
      path("M-11 -31V-37H11V-31Z", brass) +
      dot(0, -43, 6, blue, ink) +
      jewel(0, -43, 0.55, brass);
    return (
      at(
        72,
        43,
        group("", dial, won ? "reverseTime" : "") +
          ring(59, 15, -19, gold) +
          path(
            "M-16 -20Q-15 -6 -3 0Q-15 6 -16 20H16Q15 6 3 0Q15 -6 16 -20Z",
            ice,
          ) +
          path("M-12 -15H12L0 0ZM-14 19 0 10 14 19Z", brass, "#bb6920", 1) +
          line("M-10 -15 -6 -9M8 9 11 14", snow, 1.8) +
          many(3, (i) =>
            at(
              0,
              2 + i * 3,
              group("", dot(0, 0, 1.3, gold), won ? "float" : ""),
            ),
          ) +
          pipe3("M-18 -20H18M-18 20H18", "#ffcc56", 4),
      ) +
      mirror(
        at(30, 91, pillar) +
          at(47, 93, pillar, 0.71) +
          line("M20 91 48 95 59 91", ink, 3),
      ) +
      path("M45 93 49 72 72 60 95 72 99 93Z", blue) +
      line("M43 74 72 61 101 74", gold, 3) +
      arch(72, 95, 0.91, brass) +
      steps(72, 95)
    );
  }
  function lunar() {
    const dome =
      path("M-16 0A16 18 0 0 1 16 0Z", ice) +
      line("M-11 -6Q-10 -12 -5 -13", snow, 2.5) +
      oval(0, 0, 17, 4, steel) +
      bush(0, -2, 0.52, copper);
    const minaret =
      path("M-10 0 -6 -33H6L10 0Z", steel) +
      lancet(0, -6, 1, blue) +
      path("M-9 -33Q-17 -43 0 -56Q17 -43 9 -33Z", blue) +
      line("M-10 -33H10M0 -55V-61", gold, 2.5) +
      dot(0, -62, 2.6, brass, ink);
    return (
      path(
        "M54 5C-22 25 10 125 99 102Q124 95 134 64Q98 93 54 70Q15 45 54 5Z",
        stone,
      ) +
      line("M42 14Q-6 63 61 95", "#fffacb", 3) +
      many(4, (i) =>
        oval(24 + i * 6, 45 + i * 12, 3 + (i % 2), 4, "#b6a3ac", "#fae6c7", 1),
      ) +
      at(77, 79, minaret, 1.1) +
      at(51, 76, minaret, 0.74) +
      at(103, 77, minaret, 0.81) +
      path("M38 73 78 58 116 71 114 89 79 97 38 88Z", blue) +
      at(43, 78, dome, 0.86) +
      at(109, 78, dome, 0.85) +
      path("M57 88V62Q77 28 97 62V88Z", steel) +
      path("M53 63Q53 51 77 34Q101 51 101 63Z", blue) +
      line("M54 62H100M77 36Q66 50 66 62M77 36Q88 50 88 62", gold, 2.3) +
      arch(77, 94, 0.92, brass) +
      steps(77, 95) +
      at(
        111,
        20,
        group(
          "",
          dot(0, 0, 9, violet, ink) + ring(15, 4, -20, gold, 1.5),
          won ? "float" : "",
        ),
      ) +
      (won
        ? at(
            76,
            26,
            ring(35, 9, -7, cyan, 1.15) +
              dot(-31, 8, 5, reef, ink) +
              dot(19, -10, 3, ice, ink),
          )
        : "")
    );
  }
  function stellar() {
    const array =
      path("M-13 -21H13V21H-13Z", blue) +
      many(5, (i) => line("M-12 " + (i * 9 - 18) + "h24", "#73c6fa", 1.15)) +
      line("M0 -20V20", gold, 2) +
      line("M-13 -21V21M13 -21V21", "#ffa64a", 2);
    return (
      mirror(
        pipe3("M20 54 55 35 56 69 25 78", "#8ba1ad", 5) +
          at(24, 50, group("rotate(-24)", array), 0.89),
      ) +
      at(
        72,
        42,
        ring(37, 37, 0, "#9c6949", 5) +
          group(
            "",
            many(8, (i) =>
              group(
                "rotate(" + 45 * i + ")",
                path("M-8 -31 -12 -39 0 -41 12 -39 8 -31Z", steel) +
                  line("M-5 -35H5", gold, 2),
              ),
            ),
            won ? "spin" : "",
          ) +
          dot(0, 0, 30, ink) +
          group(
            "",
            many(9, (i) =>
              group(
                "rotate(" + 40 * i + ")",
                path("M-12 -16Q-2 -19 4 -30L10 -14Z", flame, "none"),
              ),
            ),
            won ? "reverseTime" : "",
          ) +
          dot(0, 0, won ? 24 : 19, won ? brass : flame, "#ff722b") +
          dot(-4, -4, won ? 15 : 10, "#ffef82") +
          dot(-8, -9, 5, "#fffaca") +
          ring(48, 12, -21, "#ffac32", 2.8),
      ) +
      mirror(
        path("M18 89 28 71 48 63 60 90 47 95Z", slate) +
          line("M30 78 47 72M27 84 46 78", gold, 2.3) +
          jewel(46, 86, 0.65, flame),
      ) +
      path("M48 93 52 75 72 65 92 75 96 93Z", steel) +
      arch(72, 96, 0.86, slate) +
      steps(72, 96)
    );
  }
  function cathedral() {
    const needle =
      path("M-10 0 -7 -42 0 -74 8 -42 11 0Z", slate) +
      path("M0 -74 8 -42 0 -33 -7 -42Z", violet) +
      line("M0 -66V-38", "#fcb2ff", 1.3) +
      lancet(0, -8, 1.18, neon) +
      path("M-11 0 0 24 11 0 0 4Z", violet) +
      line("M0 7V16", cyan);
    return (
      mirror(
        at(21, 72, needle, 0.66) +
          at(42, 81, needle, 1.02) +
          path("M20 61Q41 56 50 32L61 80 51 88Q44 63 20 69Z", slate) +
          line("M25 65Q41 61 47 50", "#d579ff", 1.8) +
          at(25, 89, group("rotate(24)", jewel(0, 0, 0.73, neon))),
      ) +
      path("M44 82 54 28 72 4 90 28 100 82 72 96Z", slate) +
      at(
        72,
        42,
        dot(0, 0, 28, ink) +
          ring(26, 26, 0, "#ab53ff", 4) +
          group(
            "",
            many(8, (i) =>
              group(
                "rotate(" + 45 * i + ")",
                jewel(0, -27, 0.65, won ? ice : neon),
              ),
            ),
            won ? "spin" : "",
          ) +
          ring(48, 10, -16, "#ff66c8", 3.3) +
          dot(0, 0, 19, "#0b061b", won ? cyan : "#ffa6ea") +
          (won
            ? group(
                "",
                many(5, (i) =>
                  group(
                    "rotate(" + 72 * i + ")",
                    line("M-2 -3Q-15 -12 0 -16", cyan, 2),
                  ),
                ) + dot(0, 0, 6, ice),
                "reverseTime",
              )
            : ""),
      ) +
      mirror(at(56, 89, needle, 0.51)) +
      arch(72, 96, 1.04, violet) +
      steps(72, 96)
    );
  }

  function eternity() {
    const trim = won ? "#ffd268" : "#dfb675";
    const marble = paint("marble");
    const halo = at(
      72,
      40,
      ring(34, 34, 0, trim, 1.6) +
        ring(49, 15, -21, trim, 1.35) +
        ring(49, 15, 21, trim, 1.35) +
        group(
          "",
          many(12, (i) =>
            group(
              "rotate(" + i * 30 + ")",
              jewel(
                0,
                -34,
                i % 3 === 0 ? 0.62 : 0.34,
                i % 3 === 0 ? violet : brass,
              ),
            ),
          ),
          won ? "spin" : "",
        ),
    );
    // Three terraces on each side carry the colors of the earlier realms.
    const wing = (x: number, y: number, angle: number, k: number, f: string) =>
      at(
        x,
        y,
        group(
          "rotate(" + angle + ")",
          path("M0 0Q-26 -4 -39 -38Q-24 -26 -5 -28L4 -20Z", marble) +
            path("M-39 -38Q-29 -20 -6 -20L-5 -28Q-23 -26 -39 -38Z", brass) +
            line("M-27 -22Q-18 -12 -6 -10M-19 -13L-7 -6", "#9283ad", 1.4) +
            jewel(-16, -18, 0.96, f),
        ),
        k,
      );
    const tower =
      path("M-9 0 -7 -32H7L9 0 0 8Z", marble) +
      path("M-11 -30Q-4 -40 0 -56Q4 -40 11 -30L0 -27Z", brass) +
      line("M0 -49 -4 -32M-8 -30 0 -28 8 -30", snow, 1.45) +
      lancet(0, -5, 0.95, won ? ice : violet) +
      jewel(0, -55, 0.48, brass);
    const foundation =
      path("M20 79 72 68 124 79 110 89 89 92 72 102 55 92 34 89Z", violet) +
      path("M20 79 72 66 124 79 72 93Z", marble) +
      line("M29 83 72 94 115 83", trim, 2.2) +
      mirror(jewel(38, 91, 0.72, brass) + jewel(49, 96, 0.49, ice));
    const galaxy = at(
      72,
      44,
      dot(0, 0, 22, brass, ink) +
        dot(0, 0, 19, blue, ink) +
        group(
          "",
          many(3, (i) =>
            group(
              "rotate(" + 120 * i + ")",
              line("M0 0C-13 7 -21 -8 -6 -16", "#bca8ff", 2.4) +
                line("M0 -1Q-15 2 -12 -12", cyan, 1) +
                dot(5, -14, 1.35, snow) +
                dot(10, -6, 0.85, gold),
            ),
          ),
          won ? "reverseTime" : "",
        ) +
        dot(0, 0, 5, light) +
        at(0, 0, star),
    );
    const throne =
      path("M52 72 48 51 56 53 62 64H82L88 53 96 51 92 72 72 82Z", brass) +
      path("M56 62H88L84 68H60Z", violet) +
      mirror(dot(51, 52, 3, brass, ink) + jewel(55, 64, 0.7, ice)) +
      path("M55 85V71L72 58 89 71V85Z", marble) +
      arch(72, 86, 0.81, brass);
    const king =
      path(
        "M-11 0 -10 -5 -6 -8 -4 -16Q-16 -27 -9 -30Q-4 -33 0 -28Q4 -33 9 -30Q16 -27 4 -16L6 -8 10 -5 11 0Z",
        brass,
        ink,
        1.9,
      ) +
      pipe3("M0 -29V-40M-5 -36H5", "#ffdc61", 3.2) +
      line("M-6 -16H6M-6 -8H6M-10 -4H10", ink, 1.6) +
      line("M-7 -27 -3 -20M-2 -14 -3 -10M-8 -2H8", snow, 1.5) +
      jewel(0, -22, 0.52, violet);
    // Separate marble tiles lead up to the gate.
    const causeway = many(3, (row) =>
      many(3, (col) => {
        const dx = col - 1;
        return at(
          72 + dx * (9 + row * 2),
          87 + row * 7 + Math.abs(dx) * 1.5,
          path(
            "M-5 0 0 -3 5 0 0 4Z",
            (row + col) % 2 ? blue : marble,
            ink,
            0.95,
          ),
          0.92 + row * 0.17,
        );
      }),
    );
    return (
      halo +
      mirror(
        wing(48, 57, 0, 1.09, jade) +
          wing(43, 70, -11, 0.94, violet) +
          wing(44, 82, -22, 0.84, ice),
      ) +
      foundation +
      mirror(at(34, 79, tower, 0.63) + at(48, 79, tower, 1.02)) +
      path("M48 76 52 31 72 10 92 31 96 76Z", marble) +
      path("M47 34 52 13 62 22 72 3 82 22 92 13 97 34 72 25Z", brass) +
      jewel(72, 17, 0.9, violet) +
      galaxy +
      throne +
      (won
        ? at(72, 58, group("", king, "float"), 0.92) +
          mirror(
            at(37, 17, star) + at(16, 52, star, 0.85) + at(29, 93, star, 0.78),
          )
        : at(72, 51, jewel(0, -6, 1.23, active ? brass : steel))) +
      causeway
    );
  }

  const land = [18, 22, 24, 25].includes(index)
    ? ""
    : oval(72, 97, 62, 11, "#20152e42", "none") +
      path(
        "M9 87 47 76 114 77 134 87 131 95 110 101 72 108 28 102 10 95Z",
        slate,
      ) +
      path(
        "M9 87 47 73 114 76 134 87 109 96 72 103 24 97Z",
        index === 2
          ? stone
          : index < 6
            ? pine
            : [
                pine,
                violet,
                jade,
                slate,
                straw,
                flame,
                slate,
                oak,
                blue,
                pine,
                steel,
                ice,
                pine,
                ice,
                violet,
                slate,
                stone,
                slate,
                slate,
              ][index - 6],
      ) +
      line("M17 94 28 99 51 102M87 103 107 99", "#99818d", 1.5);
  function refuge() {
    return (
      tree(111, 87, 1.25) +
      tree(25, 90, 0.95) +
      path("M32 89V51L57 23 116 42V85L84 96Z", stone) +
      path("M84 96V54L116 42V85Z", oak) +
      line(
        "M34 53V88L84 95V54M32 60 84 64M57 32V62M36 60 50 43M80 63 65 44M112 52V84",
        "#62332d",
        4,
      ) +
      at(96, 48, chimney) +
      path(
        "M19 59Q39 41 52 18L87 15Q95 16 103 29T125 49L85 61 55 31 29 62Z",
        straw,
      ) +
      many(4, (i) =>
        at(
          i * 7,
          i * 8,
          line(
            "M55 20Q71 23 88 17M60 22l-1 3M70 21l1 3M81 20l3 3",
            "#a85a28",
            1.2,
          ),
        ),
      ) +
      path(
        "M17 58Q37 42 50 18Q55 10 60 19Q77 45 94 56L91 63 84 61 81 64 56 32 31 62 25 60 21 63Z",
        straw,
      ) +
      line("M22 56Q41 39 54 19L86 56", "#fff0a1", 2) +
      roundWindow(100, 68, 7) +
      roundWindow(43, 73, 5) +
      door(64, 93, 0.89) +
      steps(64, 94) +
      at(56, 57, pawn, won ? 1 : 0.65) +
      bush(111, 91, 0.85) +
      bush(28, 93, 0.7) +
      many(5, (i) =>
        dot(20 + i * 3, 87 + (i % 2) * 3, 1.4, i % 2 ? gold : "#ff9d97"),
      )
    );
  }
  function burrow() {
    const mushroom =
      path("M-3 0  -2 -10H2L4 0Z", stone) +
      path("M-10 -8Q-9 -19 0 -20Q9 -18 10 -8Q0 -4 -10 -8", red) +
      dot(-3, -15, 2, "white") +
      dot(4, -12, 1.5, gold);
    return (
      at(94, 54, chimney, 1.15) +
      tree(27, 78, 1.3) +
      path("M12 87Q20 28 64 31Q119 14 130 87Q84 104 12 87", pine) +
      path("M22 87Q31 40 64 41Q110 34 121 86L76 96Z", oak) +
      many(5, (i) => line("M34 " + (60 + i * 6) + "l75 -2", "#713428", 1)) +
      path(
        "M12 83Q12 53 38 37Q58 22 88 28Q125 28 132 80Q120 80 112 62Q103 54 96 56Q84 55 75 48Q57 39 42 55Q32 55 28 71Q25 82 12 83Z",
        pine,
      ) +
      line("M21 60Q47 21 90 32Q110 33 120 52", "#badd6e", 3) +
      roundWindow(99, 70, 9) +
      roundWindow(32, 72, 6) +
      dot(62, 72, 24, stone, ink) +
      dot(62, 72, 20, active ? light : pine, ink) +
      at(
        62,
        72,
        line(
          "M-14 -13V13M-7 -18V18M0 -19V19M7 -18V18M14 -13V13",
          "#22433a",
          1,
        ) +
          line("M-17 -9H-9M-17 9H-9", gold, 2) +
          dot(4, 0, 3, brass, ink),
      ) +
      steps(62, 94) +
      bush(111, 91) +
      at(117, 92, mushroom) +
      at(25, 92, mushroom, 0.8) +
      at(34, 96, mushroom, 0.55) +
      many(won ? 18 : 5, (i) =>
        at(
          31 + i * 4.6,
          52 - 16 * Math.sin(i * 0.18) + (i % 3) * 3,
          dot(0, 0, 3, pink) + dot(0, 0, 1, gold),
        ),
      )
    );
  }
  function hearth() {
    const dragon =
      path(
        "M0 0Q11 -14 4 -24L0 -33 10 -29 15 -32 14 -26 22 -20 20 -15 12 -18Q16 -7 7 3Z",
        brass,
      ) + dot(10, -24, 1.6, ink);
    const fire =
      path("M-3 -9 -5 -19H5L3 -9Z", slate) +
      line("M0 -9V0", ink, 4) +
      path("M-4 -19Q-9 -24 -2 -30L0 -38Q10 -22 4 -19Z", red) +
      path("M-2 -19L0 -29 3 -19", gold, "none");
    return (
      tree(14, 84, 1.05) +
      path("M24 87V52L54 20 120 50V83L78 96Z", oak) +
      path("M78 96V55L120 50V83Z", "#522935") +
      many(12, (i) =>
        line("M" + (27 + i * 4.4) + " 53v" + (34 + i * 0.68), "#6d3733", 1.3),
      ) +
      path("M51 20 92 16 132 48 79 60Z", slate) +
      many(5, (i) =>
        at(
          i * 6.8,
          i * 6.6,
          line("M53 21 93 16", "#1b1d32", 2) + line("M55 22 93 17", "#99aaba"),
        ),
      ) +
      path("M14 56 52 16 89 59 79 61 52 32 23 60Z", oak) +
      line("M18 55 52 19 84 56M53 19 95 15 126 44", gold, 2.2) +
      at(90, 20, dragon, 0.59) +
      at(52, 27, dragon, 0.75) +
      group("translate(52 27) scale(-.75 .75)", dragon) +
      line("M26 59V87L77 95V57M29 58 75 60", ink, 4) +
      door(52, 91, 1.13) +
      steps(52, 92) +
      roundWindow(52, 47, 6) +
      many(3, (i) =>
        at(
          86 + i * 14,
          73 - 3 * i,
          dot(0, 0, 8.5, won ? brass : stone, ink) +
            path("M0 0V-7A7 7 0 0 1 7 0H-7A7 7 0 0 0 0 7Z", red) +
            dot(0, 0, 3, won ? light : slate, ink),
        ),
      ) +
      at(24, 94, fire, 0.83) +
      at(78, 97, fire, 0.84) +
      path("M91 93Q98 86 107 90Q118 80 131 88L110 96Z", "#e7f5ff")
    );
  }
  function manor() {
    const gear =
      many(10, (i) =>
        group(
          "rotate(" + i * 36 + ")",
          path("M-2 -10V-15H2V-10", brass, ink, 1),
        ),
      ) +
      dot(0, 0, 11, brass, ink) +
      dot(0, 0, 7, slate, ink) +
      many(3, (i) =>
        group("rotate(" + i * 60 + ")", line("M0 -8V8", gold, 2)),
      ) +
      dot(0, 0, 3, brass, ink);
    const pipe = (d: string) =>
      line(d, ink, 7) + line(d, "#cc7339", 4) + line(d, gold, 1);
    return (
      pipe("M113 77V26h8V15") +
      pipe("M98 55V13") +
      path("M24 88V44L92 34 116 46V86L76 97Z", "#ad5241") +
      many(10, (i) =>
        at(
          0,
          46 + i * 4.5,
          line(
            "M26 0H106M" + (29 + (i % 2) * 6) + " 0v4m12 -4v4m28 -4v4m20 -4v4",
            "#79383a",
          ),
        ),
      ) +
      path("M17 47 31 26 102 25 122 47 77 54Z", copper) +
      line("M19 46 78 52 120 46", gold, 2) +
      path("M41 90V29H80V96Z", oak) +
      path("M36 32Q37 13 61 8Q81 13 85 32Z", copper) +
      line("M61 3V9M61 10Q48 17 48 31M62 10Q74 18 74 31", gold, 1.6) +
      dot(61, 5, 3, brass, ink) +
      dot(61, 41, 19, brass, ink) +
      dot(61, 41, 15, "#fff0c2", ink) +
      at(
        61,
        41,
        many(12, (i) =>
          group("rotate(" + 30 * i + ")", line("M0 -13V-11", ink, 1.5)),
        ) +
          line("M-7 -6 0 0 7 -8", ink, 2.2) +
          dot(0, 0, 2, red),
      ) +
      door(61, 94, 1.06) +
      steps(61, 95) +
      roundWindow(33, 57, 5) +
      roundWindow(92, 61, 6) +
      pipe("M17 88V76Q17 70 23 70H34V87") +
      pipe("M107 52V75H119V87") +
      at(94, 82, group("", gear, won ? "spin" : ""), 0.92) +
      at(114, 87, group("", gear, won ? "spin" : ""), 0.6) +
      bush(29, 93, 0.75)
    );
  }
  function dojo() {
    const roof =
      path(
        "M-55 -5Q-31 1 -12 -20L12 -20Q32 1 55 -5Q48 6 35 6H-35Q-48 6 -55 -5",
        slate,
      ) +
      many(13, (i) =>
        line("M" + (i - 6) * 2 + " -17L" + (i - 6) * 6 + " 1", "#8995ac", 0.85),
      ) +
      line("M-53 -3Q-44 3 -33 3H33Q44 3 53 -3M-15 -20H15", gold, 1.6) +
      dot(-15, -21, 2, brass) +
      dot(15, -21, 2, brass);
    const floor =
      path("M-36 0V-25H36V0Z", red) +
      path("M-30 -2V-22H30V-2Z", light) +
      many(11, (i) => line("M" + (i * 5 - 25) + " -22V-2", "#853731", 1)) +
      line("M-30 -15H30M-30 -8H30", "#853731") +
      line("M-16 -23V0M16 -23V0", "#ad2b2b", 4) +
      line("M-42 0H42", ink, 5) +
      line("M-40 -1H40", gold, 1.5);
    return (
      path("M24 89 110 86 121 92 82 101 22 95Z", slate) +
      at(70, 88, floor, 1.09) +
      at(70, 63, roof) +
      at(70, 43, floor, 0.7) +
      at(70, 26, roof, 0.78) +
      line("M70 3V11", gold, 3) +
      dot(70, 5, 3, brass, ink) +
      steps(70, 91) +
      line("M28 75H50M90 75H112", "#9e292c", 3) +
      many(6, (i) =>
        line("M" + (31 + i * 7 + (i >= 3 ? 41 : 0)) + " 76v10", ink, 2),
      ) +
      path(
        "M12 94Q31 77 15 59L8 54 19 56 29 70 34 53 40 49 31 75 26 94Z",
        oak,
      ) +
      bush(16, 58, 0.98, pink) +
      bush(31, 50, 1.05, pink) +
      bush(18, 46, 1, pink) +
      bush(41, 58, 0.69, pink) +
      bush(26, 95, 0.72) +
      at(
        118,
        93,
        path("M-5 0 0 -15 5 0", stone) +
          path("M-5 -10V-20H5V-10Z", light) +
          path("M-10 -20 0 -28 10 -20Z", slate),
      ) +
      many(won ? 15 : 3, (i) =>
        oval(10 + i * 8, 54 + ((i * 17) % 42), 1.9, 1.2, "#ffabc6"),
      )
    );
  }
  function bastion() {
    const flag =
      path(
        "M0 0V-20Q8 -24 20 -18L15 -15 20 -10Q7 -15 0 -10Z",
        won ? brass : blue,
      ) + dot(0, -21, 2, gold);
    const tower =
      path("M-13 0V-46H13V0Q0 5 -13 0", stone) +
      many(6, (i) =>
        at(
          0,
          -39 + i * 6,
          line("M-12 0Q0 3 12 0M" + (i % 2 ? 6 : -6) + " 1v5", "#b29591", 0.95),
        ),
      ) +
      path("M-16 -43V-50H16V-43Q0 -38 -16 -43", stone) +
      path("M-19 -49Q-5 -68 0 -84Q6 -66 19 -49Q0 -44 -19 -49", blue) +
      line(
        "M-16 -50Q0 -46 16 -50M-11 -59Q0 -56 11 -59M0 -84 -7 -60",
        gold,
        1.5,
      ) +
      dot(0, -84, 2.6, brass, ink) +
      path("M-3 -21V-32Q0 -39 3 -32V-21Z", light) +
      line("M-13 -6Q0 -2 13 -6", "#867289", 3);
    return (
      at(69, 24, flag, 0.85) +
      at(69, 86, tower, 0.76) +
      at(44, 80, tower, 0.74) +
      at(99, 80, tower, 0.76) +
      path("M24 86V55H117V86L71 98Z", stone) +
      path(
        "M47 93V44H55V50H62V44H70V50H78V44H86V50H93V44H99V92L71 97Z",
        stone,
      ) +
      line("M48 55H98M49 58H97", "#937789", 2) +
      at(28, 89, tower, 0.91) +
      at(114, 89, tower, 0.91) +
      door(72, 96, 1.15) +
      steps(72, 97) +
      many(2, (i) =>
        at(
          51 + i * 42,
          60,
          path("M-6 0H6V18L0 24 -6 18Z", blue) + at(0, 16, pawn, 0.69),
        ),
      ) +
      bush(24, 94, 0.85) +
      bush(119, 93, 0.84) +
      (won ? at(28, 14, flag, 0.55) + at(114, 14, flag, 0.55) : "")
    );
  }
  const x = [
    64, 62, 52, 61, 70, 72, 61, 53, 72, 72, 68, 72, 68, 75, 62, 72, 72, 72, 72,
    72, 72, 72, 77, 72, 72, 72,
  ][index];
  const marker = active
    ? at(
        x,
        100,
        oval(0, -9, 20, 20, paint("aura"), "none") +
          oval(0, 0, 11, 3, brass) +
          group("", pawn, "float"),
      )
    : won
      ? at(
          132,
          85,
          line("M-11 0V-34", ink, 3) +
            path("M-11 -32H10V-6L0 -12 -11 -6Z", "#086757", gold, 1.7) +
            path("M-7 -25 -3 -22 0 -28 3 -22 7 -25 5 -17H-5Z", gold, "none") +
            dot(-11, -34, 2.5, brass, ink),
        ) +
        at(22, 28, star) +
        at(102, 12, star, 0.8)
      : "";
  return (
    defs +
    land +
    [
      refuge,
      burrow,
      hearth,
      manor,
      dojo,
      bastion,
      elderwood,
      observatory,
      coral,
      coven,
      pharaoh,
      dragon,
      foundry,
      colossus,
      ronin,
      helix,
      vanguard,
      singularity,
      monastery,
      glacier,
      labyrinth,
      chronos,
      lunar,
      stellar,
      cathedral,
      eternity,
    ][index]() +
    marker
  )
    .replaceAll("url(#", "url(#" + id)
    .replaceAll('id="', 'id="' + id);
}
export const PuzzleHouseArt = memo(function PuzzleHouseArt({ index, status, className = "" }: {
  index: number; status: Status; className?: string;
}) {
  const id = "mortal" + useId().replace(/[^a-z0-9_-]/gi, "");
  return (
    <svg
      aria-hidden="true"
      width="144"
      height="112"
      viewBox="0 0 144 112"
      className={styles.art + " " + className}
      data-status={status}
      strokeLinejoin="round"
      strokeLinecap="round"
      dangerouslySetInnerHTML={{ __html: illustration(index, status, id) }}
    />
  );
});
