import { bots } from "../bots";
import { allowedCommentary, type MoveContext } from "../botCommentary";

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

export function openingsFor(bot: number) {
  const id = bots[bot].id;
  return [greetings[id], ...openings[id]];
}

export function allowedLine(bot: number, text: string, position?: MoveContext) {
  return !!bots[bot] && ((!position && openingsFor(bot).includes(text)) || allowedCommentary(text, position));
}
