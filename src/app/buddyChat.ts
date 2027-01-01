export const buddyNames = ["ToT", "The Eternal Pawn", "Ember Fox", "Frostwing", "Iron Rook", "Jade Ronin", "War Fan"] as const;
export type BuddyName = typeof buddyNames[number];

export const milestonePraise: Record<BuddyName, string> = {
  ToT: "You earned it! Let’s try that skill on a fresh board.",
  "The Eternal Pawn": "One step at a time, my friend. Look how far you’ve come.",
  "Ember Fox": "Now that’s a trophy worth showing off.",
  Frostwing: "I’m proud of you. Take a moment to enjoy this one.",
  "Iron Rook": "We did it! Can I hold the trophy?",
  "Jade Ronin": "Practice rewarded. Well earned.",
  "War Fan": "Ha! That’s how you earn a trophy.",
};

export const woodpeckerPraise = {
  ToT: ["Nice!", "You know your stuff!", "That’s the move!", "Spot on!", "You got it!"],
  "The Eternal Pawn": ["Well earned!", "You saw it through!", "A brave finish!", "Steady and sure.", "Onward, my friend!"],
  "Ember Fox": ["Smooth…", "Sly move!", "Very sneaky.", "A little mischief!", "Caught ’em!"],
  Frostwing: ["Beautifully done.", "You found it!", "So graceful!", "That was lovely.", "I’m proud of you!"],
  "Iron Rook": ["WHOA!", "You did it!", "I saw that too!", "Can we do it again?!", "Oh, that was GOOD!"],
  "Jade Ronin": ["Precise.", "Well read.", "Clean finish.", "Perfect timing.", "Sharp eyes."],
  "War Fan": ["Ha! Nailed it.", "Now that’s a move!", "Ruthless!", "I like your style.", "Keep ’em coming!"],
} as const satisfies Record<BuddyName, readonly [string, string, string, string, string]>;

export const greetings: Record<BuddyName, string> = {
  ToT: "Hi, I’m ToT, your chess coach.",
  "The Eternal Pawn": "Even the toughest position can be understood. Let’s work through it one move at a time.",
  "Ember Fox": "Show me a game. Let’s see what slipped past your opponent.",
  Frostwing: "How did your last game feel? We can take it at your pace.",
  "Iron Rook": "Oh! You’re here! I’ve been waiting to hear about your game!",
  "Jade Ronin": "One position. One lesson. Where shall we begin?",
  "War Fan": "Enough waiting. Which move is giving you trouble?",
};

// Shared examples keep the design previews and the coach's speaking style in sync.
export const buddyExamples = {
  "The Eternal Pawn": {
    loss: "We can come back from that. Find the move that left your queen exposed, then replay it with a defender in place.",
    fork: "Face the threat head-on. Find a square where their knight could attack two of your pieces, then guard that square or move one target.",
    win: "A victory earned! Find the move that turned the game so you can use that idea again.",
  },
  "Ember Fox": {
    loss: "A queen makes fine bait… when you mean to offer it. Which piece snuck up on her?",
    fork: "Borrow your opponent’s eyes. Where would you land a knight to steal two targets at once? Cover that square before they spot it.",
    win: "Nicely played. When did they first take the bait?",
  },
  Frostwing: {
    loss: "Ouch, losing your queen can really sting. Want to look at the move together?",
    fork: "Those knight jumps are easy to miss. Take a breath and check whether one jump could hit two of your pieces.",
    win: "I’m so happy for you! Which move are you proudest of?",
  },
  "Iron Rook": {
    loss: "Oh NO! The queen! I wish I’d been there to guard her!",
    fork: "One little knight can hit BOTH of us?! Check its next jumps before you move, especially near your king!",
    win: "YOU WON! Oh, tell me everything! How did you finish it?",
  },
  "Jade Ronin": {
    loss: "Find the moment her guard fell.",
    fork: "Two targets. One landing square. Guard it.",
    win: "Well played. Remember the turning point.",
  },
  "War Fan": {
    loss: "Ugh, a free queen. Rewind one move. Which attack went unanswered?",
    fork: "That blasted knight again. Count its jumps and shut down the one that hits two targets.",
    win: "Ha! Finally, some good news. Show me the finishing blow.",
  },
};

const sentences = new Intl.Segmenter(undefined, { granularity: "sentence" });

// Keep the punctuation with its phrase. Dots in move numbers and separators
// inside numbers are part of the notation, not pauses in the explanation.
export function replyPhrases(text: string) {
  const phrases: string[] = [];
  let start = 0;
  for (const { 0: mark, index } of text.matchAll(/[,!":;?.…“”。，！？：；]+|[\r\n]+/gu)) {
    const after = index + mark.length;
    if (/^[.,:]$/.test(mark) && /\d/.test(text[index - 1]) && /\d/.test(text[after])) continue;
    if (/^\.{1,3}$/.test(mark) && /(?:^|\s)\d+$/.test(text.slice(start, index)) &&
      /^\s*(?:[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8]|O-O)/.test(text.slice(after))) continue;
    const openingQuote = mark === "“" || (mark === '"' && (!index || /\s/.test(text[index - 1])));
    const end = openingQuote ? index : after;
    const phrase = text.slice(start, end);
    if (!phrase.trim()) continue;
    phrases.push(phrase);
    start = end;
  }
  const tail = text.slice(start);
  if (phrases.length && !tail.trim()) phrases[phrases.length - 1] += tail;
  else if (tail) phrases.push(tail);
  return phrases;
}

// Keep speech habits out of the history sent back to the model.
export function chatVoice(name: BuddyName, text: string) {
  if (name !== "ToT") return text;
  let index = 0;
  return Array.from(sentences.segment(text), ({ segment }) => {
    const line = segment.trimEnd();
    if (!/[\p{L}\p{N}]/u.test(line) || /(?:ok ok|got it)\?$/i.test(line)
      || /(?:^|\s)\d+\.{1,3}$/.test(line)) return segment;
    const tag = index++ % 2 ? "ok ok?" : "got it?";
    return line.replace(/[.。]$/, "") + (/[!?！？]$/.test(line) ? " " : ", ") + tag + segment.slice(line.length);
  }).join("");
}
