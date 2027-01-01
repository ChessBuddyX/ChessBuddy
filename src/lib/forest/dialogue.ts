import type { Chess, Move } from "chess.js";
import type { Reaction } from "@/lib/reef/portraits";
import { allowedCommentary, type MoveContext } from "@/lib/botCommentary";
import { rotateLine } from "@/lib/rotateLine";
import type { forest } from "./cast";

const moods = {
  opening: "Neutral", quiet: "Thinking", castle: "Happy", capture: "Angry", check: "Shocked",
  promotion: "Shocked", escape: "Happy", pass: "Angry", threat: "Scary", taken: "Happy",
  loss: "Sad", win: "Victory", draw: "Thinking",
  fork: "Shocked", queen: "Angry", crown: "Shocked", danger: "Shocked", calm: "Happy", scare: "Scary",
} satisfies Record<string, Reaction>;
export type Cue = keyof typeof moods;
export const examples: Record<Reaction, Cue> = {
  Neutral: "opening", Happy: "castle", Angry: "capture", Shocked: "check",
  Thinking: "quiet", Scary: "threat", Sad: "loss", Victory: "win",
};
type Lines = Record<Cue, string[]>;
type Id = typeof forest[number]["id"];

// The speaker is always the bot. @ is the player's moving piece.
export const scripts = {
  momi: {
    fork: ["Check and a missing parcel!", "You grabbed one on the way to my king!", "A capture with express check!"],
    queen: ["You took my queen! Who signs the mail now?", "That was my fastest courier!", "My queen had a whole route left!"],
    crown: ["A queen at the finish line!", "One crown, delivered!", "Your new queen beat my record!"],
    danger: ["Queen, take the shortcut!", "Hey! My queen is on that trail!", "You’re chasing my queen!"],
    calm: ["Now that’s a smooth delivery!", "You’re quick! Want a job?", "I’d race you any day."],
    scare: ["Something just rang my bell from inside the bag.", "Keep listening. The next step will be silent.", "Watch the branches above your king."],
    opening: ["Race you to the last rank!", "Bell tied. Parcel packed. Where’s your king?", "You brought the board! I brought snacks.", "One express game coming right up!", "I took the shortcut. Did I beat you here?"],
    quiet: ["Is that @ following me?", "That @ took the scenic route.", "Ooh, a new trail!", "I could squeeze past that @. Probably.", "Hold my bell. I need both paws for this.", "I know a shortcut around your @.", "Wait, was that my turn to turn left?", "I’ve got two routes. Both look fun.", "I need a bigger map."],
    castle: ["New address for your king. Got it!", "Special delivery to the corner!", "Ha! Your rook gets the window seat."],
    capture: ["Hey! That was my lookout!", "That one had my lunch!", "My delivery team is getting smaller.", "All right. Who rang the ambush bell?"],
    check: ["My king! Wrong address!", "Whoa! Where did that come from?", "Emergency detour!", "Check? I just sat down!"],
    promotion: ["That pawn grew up so fast!", "I could’ve sworn that was a little parcel.", "How did you get there before me?"],
    escape: ["Nice dodge! Teach me that one?", "Slippery little king!", "Ooh, you knew the shortcut too."],
    pass: ["Hey, that pawn already ran past!", "You signed for it in passing?!", "Nobody told me about the side door!"],
    threat: ["Knock knock. Check!", "Signed, sealed, delivered to your king.", "Hear that bell? Better move."],
    taken: ["Parcel collected!", "I’ll give that one a ride home.", "That fits right in my bag.", "Quick paws!"],
    loss: ["I ran right past the mate.", "You win. Want half my rice cake?", "I owe your king a victory delivery."],
    win: ["Mate delivered ahead of schedule!", "Ring the big bell! I won!", "Fastest paws in the canopy!"],
    draw: ["A tie! Split the snacks?", "Same finish line, same time.", "Two winners on the delivery slip."],
  },
  kiri: {
    fork: ["A capture and a check in one leap!", "My guard fell. My king is next!", "Two targets in a single hop!"],
    queen: ["My queen vanished in plain sight.", "You caught my best runner.", "I lost the queen’s trail."],
    crown: ["A new queen in the mist!", "A crown at the pond’s edge!", "Your queen has company now."],
    danger: ["My queen needs a hiding place.", "You picked up my queen’s trail.", "Step aside, my queen!"],
    calm: ["That was light on your feet.", "Almost as quick as my reflection.", "A graceful landing."],
    scare: ["Was that your shadow or mine?", "There’s something stirring under the mist.", "Don’t blink on the next turn."],
    opening: ["Keep an eye on the spaces between the trees.", "You take the path. I’ll take the mist.", "Let’s see how quietly you move.", "I saved you the first footprint.", "Ready? I only ask once."],
    quiet: ["I can still hear your @.", "You left a print there.", "A quiet @. Suspicious.", "One hop, two targets. Almost.", "Where is that @ really headed?", "The trail splits here.", "One square closer. Interesting.", "I’ll wait for the fog to lift.", "Even your @ casts a shadow."],
    castle: ["Two pieces, one whisper. Nice.", "Your king knows how to hide.", "Good. A moving target."],
    capture: ["That was my decoy. Mostly.", "You found me in the mist.", "I heard that one fall.", "A little too close."],
    check: ["You saw through it?", "That was almost silent!", "I need a different shadow.", "My ears missed a step."],
    promotion: ["That footprint just changed.", "A new hunter. Interesting.", "A pawn made it through the fog?"],
    escape: ["Good footwork.", "I missed by a whisker.", "You slipped right past me."],
    pass: ["You caught the afterimage!", "That was my trick.", "A sideways ambush. Clever."],
    threat: ["Check. Did you hear me arrive?", "Now the mist closes in.", "There’s your king."],
    taken: ["One less set of footprints.", "In and out.", "I was already behind it.", "A clean snatch."],
    loss: ["No shadows left. Well played.", "I couldn’t find a way through.", "You tracked me to the very end."],
    win: ["Mate. The mist clears.", "One final hop.", "You never heard the last step."],
    draw: ["Our tracks make a perfect circle.", "Even the mist can’t separate us.", "Call it a moonlit truce."],
  },
  suzu: {
    fork: ["A piece gone and my king in check!", "That thorn struck twice!", "You took a flower and caught the gardener!"],
    queen: ["My queen was in full bloom!", "You picked the rarest flower!", "My garden lost its queen."],
    crown: ["A queen in full bloom!", "A crown among the petals!", "Look at your new queen!"],
    danger: ["My queen is caught in the brambles!", "Keep away from my queen!", "You spotted my queen through the hedge!"],
    calm: ["That move deserves a blossom.", "You’ve got a green thumb.", "I like the way that’s growing."],
    scare: ["The roots go deeper than you think.", "Mind those vines behind you.", "The thorns are waking up."],
    opening: ["Mind the seedlings on the way in.", "I wonder which pawn will bloom today.", "Welcome back to my little clearing.", "I picked a flower for the winner.", "White moves first. I’ll water the back rank."],
    quiet: ["Your @ is putting down roots.", "A little space for that @ to grow.", "I wonder what you planted there.", "Is your @ getting enough sunlight?", "That changes the shape of the garden.", "I’ll give that branch a little room.", "A patient move. I like those.", "There’s a bud on that line.", "Your @ could use some company."],
    castle: ["Your king found a lovely little hedge.", "A safe spot under the cedar.", "Look at that rook stretch!"],
    capture: ["I raised that one from a seed!", "That was my favourite!", "You’re stepping on my flowers.", "I’ll remember that square."],
    check: ["My king needs cover!", "Oh! A thorn in the path.", "Where did that vine come from?", "That woke the whole garden!"],
    promotion: ["A late bloomer!", "Oh, what a magnificent promotion!", "From one tiny seed!"],
    escape: ["You found a gap in the hedge.", "A neat little sidestep.", "Look at you, light on your feet."],
    pass: ["You plucked it on the way past!", "That sprout was just passing through.", "What a sneaky little gardener!"],
    threat: ["Careful. These roses bite.", "Check. The vines have reached your king.", "Let’s see which way you run."],
    taken: ["Just a little pruning.", "I’ll plant it somewhere sunny.", "That opens up the garden.", "One for my collection."],
    loss: ["You earned this blossom.", "Even my best hedge has a gap.", "The garden bows to you."],
    win: ["Checkmate in full bloom!", "A lovely season for my side.", "We did it, little seedlings!"],
    draw: ["One flower for each of us.", "Looks like the garden needs a rest.", "An even harvest."],
  },
  orin: {
    fork: ["A capture with check. Two entries!", "My notes missed the check after that capture!", "A piece down and a king in danger!"],
    queen: ["You erased my queen!", "That chapter needed a queen.", "The queen is missing from my diagram!"],
    crown: ["A new queen for the register!", "Promotion to queen. Duly noted!", "Your pawn earned a royal title!"],
    danger: ["My queen needs a revised plan!", "An attack on the queen!", "I see my queen is your next subject."],
    calm: ["That earns a gold star.", "A fine example for my students.", "A move worth teaching."],
    scare: ["This is where the ink turns red.", "The last reader never finished this page.", "Shall we open the forbidden scroll?"],
    opening: ["Page one. Your move.", "The ink is fresh. Make it interesting.", "I’ve left space in the margin for surprises.", "My last student stole my rook. You wouldn’t.", "A new game deserves a clean scroll."],
    quiet: ["Now why move the @ there?", "I’ve seen that @ somewhere before.", "A footnote worth keeping.", "Let me check the index.", "That @ raises a good question.", "I’ll underline that one.", "A curious choice of square.", "This position needs a diagram.", "One moment. My spectacles."],
    castle: ["Textbook castling.", "A tidy chapter on king safety.", "Two moves for the price of one."],
    capture: ["You’ve crossed that one out!", "My ledger is suddenly lighter.", "I needed that for the next example.", "A most inconvenient edit."],
    check: ["An exclamation mark!", "Where are my emergency notes?", "You’ve interrupted my lecture!", "Oh. That is a check."],
    promotion: ["I’ll update the cast list.", "A remarkable change of rank.", "That pawn just graduated."],
    escape: ["Excellent answer.", "Full marks for that escape.", "I accept your correction."],
    pass: ["You read the appendix!", "That rule was in the small print.", "A scholar of en passant. I see."],
    threat: ["A practical exam. Your king is in check.", "No peeking at the answer key.", "Let’s test your reading of this position."],
    taken: ["One piece archived.", "I’ll file that under tactics.", "A small correction to the material count.", "Ink dries quickly."],
    loss: ["A new chapter, in your honour.", "It appears the tutor needs a lesson.", "I withdraw my earlier theory."],
    win: ["And that concludes the lesson.", "Checkmate. I’ll keep this scroll.", "A textbook finish!"],
    draw: ["An elegant stalemate of opinions.", "The record stands even.", "A shared footnote in history."],
  },
  renga: {
    fork: ["You took my guard with check!", "Two strikes in a single flash!", "My guard fell and my king is exposed!"],
    queen: ["You took the pack leader!", "You caught my queen on the ridge.", "My queen falls. The pack remembers."],
    crown: ["A new queen crosses the ridge!", "A queen rises through the storm!", "You fought for that crown."],
    danger: ["You’re hunting my queen!", "My queen is in your sights.", "Stay back from the pack leader!"],
    calm: ["Steady footing. Good.", "I respect that move.", "You know the mountain well."],
    scare: ["Listen for the second howl.", "Lightning never waits for permission.", "The pack is circling."],
    opening: ["The ridge is yours to cross. Try.", "I’ve cleared the field. Take the first step.", "Show me what your pack taught you.", "There’s a storm coming over the pass.", "Choose your first foothold."],
    quiet: ["Your @ is testing the boundary.", "The wind just changed.", "Does that @ have backup?", "I can hear your plan taking shape.", "High ground matters here.", "I’m watching that @.", "You move like a scout.", "A trail worth following.", "The ridge is quiet. Too quiet."],
    castle: ["Good. Fortify the gate.", "A shelter before the storm.", "Your king has found a den."],
    capture: ["You hit my patrol!", "A debt to settle.", "I know your scent now.", "You’ll have to fight for the next one."],
    check: ["You breached the gate!", "That close already?", "A strike through the clouds!", "I underestimated your reach."],
    promotion: ["Reinforcements on my ridge!", "That pawn crossed the pass.", "Your pack grows stronger."],
    escape: ["Quick reflexes.", "You know when to move.", "A narrow escape. Well done."],
    pass: ["You intercepted the runner!", "A flank attack at full speed.", "An ambush in open country!"],
    threat: ["Thunder at your gate. Check.", "I have your king’s trail.", "Move. The storm is here."],
    taken: ["One straggler caught.", "The pack closes ranks.", "That square is mine.", "A clean strike."],
    loss: ["The pass is yours.", "I yield the ridge. Well fought.", "You held your ground longer than I did."],
    win: ["The gate holds. Checkmate!", "My watch continues.", "The storm has passed. I stand."],
    draw: ["The border holds on both sides.", "Neither pack gives ground.", "We share the ridge tonight."],
  },
} satisfies Record<Id, Lines>;

export function situation(board: Chess, move: Move, escaped: boolean): Cue | null {
  const human = move.color === "w";
  if (board.isCheckmate()) return human ? "loss" : "win";
  if (board.isDraw()) return "draw";
  if (!human) return board.inCheck() ? "threat" : move.captured ? "taken" : null;
  if (move.promotion) return "promotion";
  if (board.inCheck()) return "check";
  if (move.isEnPassant()) return "pass";
  if (move.captured) return "capture";
  if (move.isKingsideCastle() || move.isQueensideCastle()) return "castle";
  return escaped ? "escape" : "quiet";
}

const pieces = { p: "pawn", r: "rook", n: "knight", b: "bishop", q: "queen", k: "king" };
export function allowedForestLine(id: Id, text: string, position?: MoveContext) {
  return (!position && scripts[id].opening.includes(text)) || allowedCommentary(text, position);
}

export function speak(id: Id, cue: Cue, move?: Move, customId?: string) {
  const key = "forest.voice." + (customId ? customId + "." : "") + id + "." + cue;
  const line = rotateLine(key, scripts[id][cue]);
  return {
    mood: moods[cue], cue, san: move?.san,
    text: line.replace("@", move ? pieces[move.piece] : "knight"),
  };
}
