import type { Insights } from "@/backend/lib/training/insights";
import { connectDB } from "@/backend/lib/mongodb";
import Game from "@/backend/models/Game";
import Progress from "@/backend/models/UserPuzzleProgress";
import User from "@/backend/models/User";
import { buddyExamples, greetings, type BuddyName } from "@/app/buddyChat";

// Normalize for matching only. Keep the original question for chess notation and other languages.
export function normalizeQuestion(question: string) {
  return question.toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim()
    .replace(/^tot\b\s*|\s+tot$/g, "")
    .replace(/^(?:hi+|hey+|hello+|yo|good morning|good afternoon|good evening)\b(?: (?:there|tot))?\s*/, "")
    .replace(/^(?:please|pls|plz) | (?:please|pls|plz|thanks|only)$/g, "");
}

const casualLines = {
  ToT: ["I’m doing well, thanks! How are you?", "You’re welcome!", "See you next time!"],
  "The Eternal Pawn": ["Ready for the toughest challenge. How are you?", "Glad to stand beside you.", "Play boldly, my friend!"],
  "Ember Fox": ["Already plotting my next trick. You?", "Our little secret.", "Keep them guessing!"],
  Frostwing: ["I’m glad you’re here. How are you feeling?", "Anytime. I’m glad I could help.", "Take care of yourself."],
  "Iron Rook": ["I’m SO happy you asked! How are you?", "Oh wow, I helped! You’re welcome!", "I’ll miss you! Come back soon!"],
  "Jade Ronin": ["At peace. You?", "Of course.", "Go well."],
  "War Fan": ["Restless. Let’s get to the board.", "Good. Now put it to use.", "Fine. Stay sharp."],
};

export function conversationReply(text: string, buddy: BuddyName = "ToT") {
  const [status, thanks, bye] = casualLines[buddy];
  if (buddy !== "ToT") {
    const example = buddyExamples[buddy];
    if (/^i (?:just )?(?:hung|lost|blundered) my queen(?: again)?$/.test(text)) return example.loss;
    if (/^i (?:just )?won(?: (?:my|the|a) game)?$/.test(text)) return example.win;
    if (/^(?:ok|okay|cool|great|got it|nice)$/.test(text)) return {
      "The Eternal Pawn": "Onward, then!", "Ember Fox": "Now you’re in on it.",
      Frostwing: "Glad that clicked for you.", "Iron Rook": "YES! You got it!",
      "Jade Ronin": "Good.", "War Fan": "Right. Let’s move.",
    }[buddy];
  }
  if (!text || /^(?:hiya|howdy|sup|whats up|wassup|whats good)$/.test(text)) return buddy === "ToT" ? "Hey! How can I help?" : greetings[buddy];
  if (/^(?:how (?:are|r) (?:you|u)(?: doing)?(?: today)?|hows it going|how do you do)$/.test(text))
    return status;
  if (/^(?:who are you|what(?:s| is) (?:your|ur) name|(?:your|ur) name|what are you)$/.test(text))
    return `I’m ${buddy}, your ChessBuddy coach.`;
  if (/^(?:what(?:s| is) )?(?:your|ur) (?:puzzle )?rating$/.test(text)) return "I don’t have a rating of my own.";
  if (/^(?:thanks|thank you|thank you so much|thx|ty|thanks a lot)$/.test(text)) return thanks;
  if (/^(?:bye|goodbye|see you|good night)$/.test(text)) return bye;
  if (/^(?:ok|okay|cool|great|got it|nice)$/.test(text)) return "👍";
  if (/^(?:help|what can you do|can you help me)$/.test(text))
    return {
      ToT: "I can explain chess, check your stats, or help you decide what to practice.",
      "The Eternal Pawn": "Bring me your toughest position. We’ll break it down move by move until you can explain the plan yourself.",
      "Ember Fox": "Let’s hunt for a trick. Show me a position or ask which tactics slip past you.",
      Frostwing: "Of course. Tell me where you feel stuck and we’ll work through it together.",
      "Iron Rook": "Oh, pick me! I can explain moves, check your stats and help you train!",
      "Jade Ronin": "Moves, patterns, practice. Choose one.",
      "War Fan": "Give me the move that’s driving you mad. Let’s find the flaw.",
    }[buddy];
  const fragment = text.match(/^(?:what(?:s| is) |what do you mean by )?(?:my )?([a-z])$/);
  if (fragment) return `What do you mean by “${fragment[1]}”?`;
}

// Give the model a response budget that matches the request. Preserve requested
// lists, variations and multi-part answers even when they span several sentences.
export function answerStyle(text: string) {
  if (/\b(briefly|one sentence|one line|short answer|just the answer|no explanation)\b/.test(text))
    return { limit: 1, tokens: 100, guide: "Give only the direct answer in one short sentence." };
  if (/\b(details?|detailed|breakdown|full report|in depth|step by step|explain more|elaborate|variation|move order|training plan)\b/.test(text))
    return { limit: 0, tokens: 500, guide: "Give the requested detail only on the topic asked about." };
  if (/ and |\b(compare|list|steps|examples|top \d+|(?:\d+|two|three|four|five) (?:tips|drills|ways|things|moves|reasons))\b/.test(text))
    return { limit: 0, tokens: 300, guide: "Answer each requested part briefly. Stop after the last requested item." };
  if (/\b(how|why|explain|improv\w*|should|advice|tips|practice|recommend\w*|suggest\w*|help)\b/.test(text))
    return { limit: 2, tokens: 150, guide: "Answer directly in at most two short sentences. Give one action only if advice was requested." };
  return { limit: 1, tokens: 100, guide: "Answer in one short sentence. Do not append advice or a follow-up question." };
}

const sentences = new Intl.Segmenter(undefined, { granularity: "sentence" });

export function formatCoachAnswer(raw: string, limit: number) {
  const answer = raw.replace(/^#{1,6}\s+/gm, "").replace(/\*\*|__/g, "").trim();
  if (!limit) return answer;
  // Stop on complete sentences, not an arbitrary character or token boundary.
  // A numbered chess line, e.g. "1. e4 e5 2. Nf3", must stay intact.
  const paragraph = answer
    .replace(/^(?:sure|certainly|of course|great question)[!.,]\s+/i, "")
    .replace(/^time window:[^\n]*\n+/i, "")
    .split(/\n\s*\n/)[0];
  if (/\b\d+\.{1,3}\s*[KQRBN]?[a-h][1-8]\b/.test(paragraph)) return paragraph;
  return Array.from(sentences.segment(paragraph), part => part.segment).slice(0, limit).join("").trim();
}

// Match a complete request, so "How can I improve my rating?" still gets coaching.
export function shortRequest(text: string) {
  return text
    .replace(/^(?:and |what about |how about )/, "")
    .replace(/^(?:(?:can|could|would) (?:you|u) (?:please )?|(?:can i|may i|i want to) know )/, "")
    .replace(/^(?:just )?(?:(?:tell|give|show)(?: me)? |do you (?:know|remember) )?(?:whats |what (?:is|are) |what |how many )?/, "")
    .replace(/\b(?:my|current|just|only)\b/g, " ")
    .replace(/\s+/g, " ").trim();
}

export async function accountReply(request: string, userId: string) {
  const fields = request.replace(/\b(?:chessbuddy |account )?(?:user ?name|myname|name)\b/g, "name")
    .replace(/\b(?:chessbuddy )?(?:(?:puzzles?|ouzzle) )?rating\b/g, "rating")
    .replace(/\b(?:and|is|whats|what is)\b/g, " ").replace(/\s+/g, " ").trim();
  if (/^(?:name|who am i|rating|name rating|rating name)$/.test(fields)) {
    await connectDB();
    const answers: string[] = [];
    if (fields !== "rating") {
      const user = await User.findById(userId).select("username").lean();
      answers.push(user ? `Your username is ${user.username}.` : "I couldn’t find your username.");
    }
    if (fields.includes("rating")) {
      const progress = await Progress.findOne({ userId }).select("puzzleRating").lean();
      answers.push(`Your puzzle rating is ${progress?.puzzleRating ?? 300}.`);
    }
    return answers.join(" ");
  }
  if (/^(?:chess|chess com|lichess|rapid|blitz|bullet|fide) (?:rating|elo)$/.test(request) || request === "elo")
    return "I can only see your ChessBuddy puzzle rating.";
  if (/^(?:saved games|games (?:have i |did i )?saved)$/.test(request)) {
    await connectDB();
    const count = await Game.countDocuments({ userId });
    return `You have ${count} saved ${count === 1 ? "game" : "games"}.`;
  }
  const puzzles = request.match(/^(?:total )?(daily )?puzzles (?:have i |did i |i )?(solved?|attempt(?:ed)?|completed?)$/);
  if (puzzles) {
    const daily = !!puzzles[1];
    const attempts = puzzles[2].startsWith("attempt");
    if (daily && attempts) return "I can see daily puzzle completions, but not daily attempts.";
    await connectDB();
    const field = daily ? "dailyCompletions.dateKey" : attempts ? "totalAttempted" : "totalSolved";
    const progress = await Progress.findOne({ userId }).select(field).lean();
    const count = (daily ? progress?.dailyCompletions?.length : attempts ? progress?.totalAttempted : progress?.totalSolved) ?? 0;
    return `You’ve ${attempts ? "attempted" : "solved"} ${count} ${daily ? "daily " : ""}${count === 1 ? "puzzle" : "puzzles"}.`;
  }
}

export function reportReply(request: string, report: Insights) {
  const metric = request.replace(/\b(?:(?:in|over|for) )?(?:(?:the )?(?:past|last) )?(?:9|30|90) ?d(?:ays?)?\b/, "").trim();
  const { days, games, accuracy, results, indicators } = report;
  const finished = results.wins + results.draws + results.losses;
  const facts = new Map([
    ["accuracy", accuracy === null ? null : `Average accuracy: ${accuracy}%`],
    ["tactical success", indicators.tactics === null ? null : `Tactical success: ${indicators.tactics}%`],
    ["blunders", `Blunders: ${report.blunders}`],
    ["mistakes", `Mistakes: ${report.mistakes}`],
    ["inaccuracies", `Inaccuracies: ${report.inaccuracies}`],
    ["games reviewed", `Reviewed games: ${games}`],
    ["wins", `Wins: ${results.wins}`],
    ["losses", `Losses: ${results.losses}`],
    ["draws", `Draws: ${results.draws}`],
    ["win rate", finished ? `Win rate: ${Math.round(1000 * results.wins / finished) / 10}%` : null],
    ["tactics missed", report.opportunities ? `Tactics missed: ${report.missed} of ${report.opportunities}` : null],
  ]);
  for (const phase of report.phases) {
    const label = phase.name[0].toUpperCase() + phase.name.slice(1);
    facts.set(phase.name + " accuracy", phase.accuracy === null ? null : `${label} accuracy: ${phase.accuracy}%`);
  }
  for (const skill of report.skills) {
    facts.set(skill.label.toLowerCase(), `${skill.label}: ${skill.score}/100`);
  }
  const keys = metric.split(/ (?:and|plus) /).map(part => part
    .replace(/^average /, "").replace(/ (?:did i make|have i made|do i have|score)$/, "")
    .replace(/^games (?:have i reviewed|did i review)$/, "games reviewed")
    .replace(/^games (?:have i won|did i win|won)$/, "wins")
    .replace(/^games (?:have i lost|did i lose|lost)$/, "losses")
    .replace(/^(?:missed tactics|tactics did i miss|tactics have i missed)$/, "tactics missed"));
  // Never give a partial answer when a second question needs reasoning.
  if (!keys.every(key => facts.has(key))) return;
  if (!games) return `No personal games were reviewed in the last ${days} days.`;
  const values = keys.map(key => facts.get(key) ?? `${key}: unmeasured`);
  return `${values.join(" · ")} (last ${days} days).`;
}
