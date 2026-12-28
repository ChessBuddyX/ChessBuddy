import { bots } from "../bots";

export const greetings: Record<string, string> = {
  "inkadori": "Eight arms ready. Your move!",
  "clawgisaki": "Polished claws. Loaded hammer.",
  "fushigill": "Stay close to the light.",
  "flowjo": "Ready for a little lesson?",
  "spikuna": "Welcome to my trench."
};

const openings: Record<string, string[]> = {
  inkadori: [
    "Eight arms, one plan. Okay, half a plan!",
    "I practiced all night. The pawns can vouch for me!",
    "Fist bump? Pick an arm!",
    "My lucky glove is on. Somewhere.",
    "Race you to the center!",
  ],
  clawgisaki: [
    "I sharpened my claws for this.",
    "Your queen has excellent taste. I want that crown.",
    "One loose pawn and the hammer comes down.",
    "Let's make this quick. I've got a tide to catch.",
    "Fresh polish. Try not to chip it.",
  ],
  fushigill: [
    "Watch the shadows between the pieces.",
    "The light is bait. It always is.",
    "Quiet. Something just moved beneath us.",
    "Sixty-four squares. Plenty of places to hide.",
    "Follow the glow if you dare.",
  ],
  flowjo: [
    "Class is in session. Surprise me.",
    "I can play blindfolded. Want to see?",
    "Today's lesson? How to stay afloat.",
    "I left a gap in my defense. Or did I?",
    "Show me something worth taking these shades off for.",
  ],
  spikuna: [
    "Down here, even kings hold their breath.",
    "The last crown is still sinking.",
    "Bring your army. The abyss is hungry.",
    "Hear that silence? Your pieces know me.",
    "Choose a square for your king's last stand.",
  ],
};

type Voice = { calm: string[]; scare: string[]; capture: string[]; check: string[]; win: string[]; loss: string[] };
const voices: Record<string, Voice> = {
  inkadori: {
    calm: ["I like that move! Teach me after the game?", "Hold on. I need another arm for this.", "Nice! You’re making me work for it.", "Wait, I think I see your plan!"],
    scare: ["Did you see that ninth arm move?", "Something just grabbed the board from below.", "That woke the thing in the ink.", "You hear that too, right?"],
    capture: ["Hey! I was looking after that one!", "Ow! Right through my guard!", "I had eight arms and still missed that.", "Okay, that was a clean hit!"],
    check: ["Check! Everybody guard the king!", "Whoa! You got past all eight arms!", "Nice check! My heart just skipped a beat."],
    win: ["Checkmate! High five? All eight?", "We did it! Want a rematch?"],
    loss: ["You got me! That finish was amazing.", "Checkmate! Can you show me that again?"],
  },
  clawgisaki: {
    calm: ["Okay, that was stylish.", "Good taste. Terrible timing.", "I might steal that move.", "A little polish and you’ll be dangerous."],
    scare: ["Hear that tapping? That’s my hammer.", "There’s a crack in the reef beneath you.", "I found a nail with your name on it.", "The pearls turned black. Bad omen."],
    capture: ["You chipped my polish for that?", "My piece! Now the claws come out.", "You’re paying for that one.", "Snatched it right out of my claw!"],
    check: ["Check? You almost made me drop my pearls!", "My king needs a better bodyguard.", "That check was sharp. I approve."],
    win: ["Checkmate. That’s how you nail a finish.", "Another pearl for my collection."],
    loss: ["You nailed it. I’ll give you that.", "You won. I still look better."],
  },
  fushigill: {
    calm: ["Quiet move. I like it.", "I see what you’re building.", "Interesting. I’ll send a scout.", "That deserves a second look."],
    scare: ["My shadows saw you coming.", "The light just went out behind you.", "Your shadow stayed behind. Curious.", "Something followed you out of the dark."],
    capture: ["One less light in the trench.", "My scouts missed that capture.", "You took one. Two shadows remain.", "A loss. I’ll adjust."],
    check: ["Check. Recall the shadows.", "You found my king in the dark.", "Good check. My scouts were too slow."],
    win: ["Checkmate. The shadows can rest.", "The lights are out. Good game."],
    loss: ["You found a way through. Well played.", "Even the shadows missed that mate."],
  },
  flowjo: {
    calm: ["Looking good, student.", "Extra credit for confidence.", "You’ve been practicing. I can tell.", "Now that deserves a gold star."],
    scare: ["What if that move never stops?", "I’ve seen this position in a thousand nightmares.", "Funny. The tide stopped when you moved.", "The water’s getting colder, isn’t it?"],
    capture: ["I liked that piece!", "A capture? I’ll add that to the exam.", "You actually got one. Impressive!", "You caught me checking my reflection."],
    check: ["A check! Class just got interesting.", "You reached my king? Gold star!", "Check already? I should put my shades down."],
    win: ["Checkmate. Class dismissed!", "Lesson over. Dessert time!"],
    loss: ["The student beats the teacher. Perfect.", "Checkmate? I’m giving you full marks."],
  },
  spikuna: {
    calm: ["A worthy move. Make another.", "You have my attention.", "Bold. I might remember your name.", "You play with nerve. Good."],
    scare: ["The trench has no floor. Keep swimming.", "Listen. The reef is holding its breath.", "The water remembers every fallen king.", "Four eyes. Every one watching you."],
    capture: ["That piece belonged to me.", "A debt in blood. I shall collect.", "You took one. I’ll take the rest.", "Mercy ends with that capture."],
    check: ["Check? Such insolence.", "You threaten my king? Fascinating.", "The crown trembles. Only for a moment."],
    win: ["Checkmate. The trench claims another.", "Your kingdom sinks. Mine remains."],
    loss: ["You dethroned me. Remember this day.", "You earned the crown. Can you keep it?"],
  },
};

const events = {
  queen: ["My queen! A royal catch.", "You took the crown jewel!", "My queen sinks into the deep."],
  fork: ["You took a piece with check! Ruthless.", "A capture and a check in one move!", "Lost a piece and my king is under fire!"],
  promotion: ["A new piece from a humble pawn!", "You reached the last rank!", "That pawn grew up fast."],
  crown: ["A new queen enters the reef.", "You earned that queen.", "A queen! All the way across the board."],
  pass: ["En passant! Sneaky.", "My pawn vanished in passing!"],
  castle: ["A new home for your king.", "Castling? Even castles sink.", "Your rook and king make a fine team."],
  draw: ["A draw. The tide is perfectly still.", "An even split of the reef."],
  danger: ["My queen is under attack!", "You’re coming for my queen.", "I see what you’re aiming at. My queen!"],
  escape: ["Good escape from check.", "Your king lives another turn.", "Slipped through the net!"],
  p: ["A little pawn with big ambitions.", "Another ripple in the pawn line.", "A pawn can’t swim backwards.", "That pawn has places to be."],
  b: ["Your bishop slides through the current.", "A new diagonal. Interesting.", "I felt that bishop glide past.", "That bishop moves like a moray."],
  n: ["Nice leap, knight.", "That knight has sea legs.", "A tricky landing for your knight.", "Hoofbeats on the ocean floor."],
  r: ["A whole tower on the move.", "Your rook looks restless.", "Make way for the rook.", "A moving fortress. Nice."],
  q: ["Her Majesty is on the move.", "I’m watching that queen.", "A royal visit!", "The queen takes a new throne."],
  k: ["Your king is taking a walk.", "A brave step for a king.", "The crown changes course.", "Careful where that king swims."],
};

export function linesFor(bot: number) {
  const id = bots[bot].id;
  return { ...events, ...voices[id], opening: [greetings[id], ...openings[id]] };
}

// Only these exact lines may be synthesized with this bot's voice.
export function allowedLine(bot: number, text: string) {
  return !!bots[bot] && Object.values(linesFor(bot)).some(lines => lines.includes(text));
}
