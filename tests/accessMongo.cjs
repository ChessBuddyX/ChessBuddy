/* eslint-disable @typescript-eslint/no-require-imports */
// Optional integration suite. Run with node --test tests/accessMongo.cjs on a machine with mongod.
require("./load.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const mongoose = require("mongoose");

const installed = spawnSync("mongod", ["--version"], { windowsHide: true }).status === 0;
test("verified signup, password reset, session revocation, activity and usage limits", { skip: !installed, timeout: 60000 }, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chessbuddy-access-"));
  const server = require("node:net").createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  const mongo = spawn("mongod", ["--bind_ip", "127.0.0.1", "--port", String(port), "--dbpath", dir,
    "--wiredTigerCacheSizeGB", "0.25", "--logpath", path.join(dir, "mongo.log")], { windowsHide: true });
  const stopped = once(mongo, "exit");
  t.after(async () => {
    await mongoose.disconnect();
    mongo.kill();
    await stopped;
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 4 });
  });
  await mongoose.connect("mongodb://127.0.0.1:" + port + "/access_test", { serverSelectionTimeoutMS: 10000 });
  assert.equal(mongo.exitCode, null);
  process.env.JWT_SECRET = "integration-test-only";
  require("../src/backend/lib/errors/withErrorHandler.ts").withErrorHandler = handler => handler;
  require("../src/backend/lib/auth/withAuth.ts").withAuth = handler => handler;
  const User = require("../src/backend/models/User.ts").default;
  const { getAccess, recordActivity, reviewDay, withQuota, LimitError } = require("../src/backend/lib/access.ts");
  const credentials = { username: "tester", email: "tester@example.test", password: "sample123", confirmPassword: "sample123", role: "dev" };
  const auth = { json: async () => credentials, headers: new Headers({ "X-Time-Zone": "Asia/Kolkata" }) };
  // Exercise real routes and MongoDB without contacting email or Redis services.
  Object.assign(process.env, {
    UPSTASH_REDIS_REST_URL: "https://redis.example.test", UPSTASH_REDIS_REST_TOKEN: "mock",
    RESEND_API_KEY: "mock", RESEND_FROM: "sender@example.test", APP_URL: "https://chess.example.test",
  });
  const emails = [], codes = new Map();
  let offline = false;
  const mock = t.mock.method(global, "fetch", async (url, options) => {
    const body = JSON.parse(options.body);
    if (url === "https://api.resend.com/emails") {
      emails.push(body);
      return Response.json({ id: "mock" });
    }
    assert.equal(url, process.env.UPSTASH_REDIS_REST_URL);
    if (offline) throw Error("Offline");
    const [, script, , key, hash] = body;
    assert.equal(body[0], "EVAL");
    assert.match(hash, /^[\da-f]{64}$/);
    if (script.includes("HSET")) {
      codes.set(key, hash);
      return Response.json({ result: 1 });
    }
    const matched = codes.get(key) === hash;
    if (matched) codes.delete(key);
    return Response.json({ result: Number(matched) });
  });
  const signUp = require("../src/app/api/auth/signup/route.ts").POST;
  const send = require("../src/app/api/auth/send-otp/route.ts").POST;
  await assert.rejects(signUp(auth), { statusCode: 400 });
  assert.equal((await send(auth)).status, 200);
  await assert.rejects(send(auth), { statusCode: 429 });
  const code = emails[0].text.match(/\d{6}/)[0];
  credentials.otp = "000000";
  await assert.rejects(signUp(auth), { statusCode: 400 });
  assert.equal(await User.countDocuments(), 0);
  credentials.otp = code;
  const signup = await signUp(auth);
  assert.equal(codes.size, 0);
  assert.ok((await User.findOne({ email: credentials.email })).emailVerifiedAt);
  await assert.rejects(require("../src/backend/lib/auth/email.ts").consumeCode(credentials.email, code), { statusCode: 400 });
  const { user } = await signup.json();
  assert.equal(user.role, "user");
  const login = await require("../src/app/api/auth/login/route.ts").POST(auth);
  assert.equal((await login.json()).user.role, "user");
  const userId = user.id;
  const headers = require.resolve("next/headers");
  const originalHeaders = require.cache[headers];
  let sessionToken = login.cookies.get("token");
  require.cache[headers] = { loaded: true, exports: { cookies: async () => ({ get: () => sessionToken }) } };
  delete require.cache[require.resolve("../src/backend/lib/auth/getAuthUser.ts")];
  const { getAuthUser } = require("../src/backend/lib/auth/getAuthUser.ts");
  if (originalHeaders) require.cache[headers] = originalHeaders;
  else delete require.cache[headers];
  assert.deepEqual(await getAuthUser(), { userId });
  const forgot = require("../src/app/api/auth/forgot-password/route.ts").POST;
  const resetPassword = require("../src/app/api/auth/reset-password/route.ts").POST;
  const unknown = await forgot({ json: async () => ({ email: "unknown@example.test" }) });
  assert.equal(unknown.status, 200);
  assert.equal(emails.length, 1);
  assert.equal(await User.countDocuments(), 1);
  assert.deepEqual(await unknown.json(), await (await forgot(auth)).json());
  await forgot(auth);
  assert.equal(emails.length, 2);
  assert.deepEqual(emails[1].to, [credentials.email]);
  assert.doesNotMatch(emails[1].text, /https?:/);
  const otp = emails[1].text.match(/\b\d{6}\b/)[0];
  const payload = { email: credentials.email, otp, password: "replacement123", confirmPassword: "replacement123" };
  const change = (overrides = {}) => resetPassword({ json: async () => ({...payload, ...overrides}) });
  const stored = await User.findById(userId).select("+resetHash +resetExpiresAt +resetAttemptsLeft");
  const { codeHash } = require("../src/backend/lib/auth/email.ts");
  assert.equal(stored.resetHash, codeHash("reset", credentials.email, otp));
  assert.notEqual(stored.resetHash, codeHash("signup", credentials.email, otp));
  assert.equal(stored.resetAttemptsLeft, 5);
  await assert.rejects(change({ email: "unknown@example.test" }), { statusCode: 400 });
  await assert.rejects(change({ otp: "" }), { statusCode: 400 });
  await assert.rejects(change({ confirmPassword: "mismatch" }), { statusCode: 400 });
  const wrong = await Promise.allSettled(Array.from({ length: 6 }, () => change({ otp: "000000" })));
  assert.ok(wrong.every(result => result.reason?.statusCode === 400));
  assert.equal((await User.findById(userId).select("+resetAttemptsLeft")).resetAttemptsLeft, 0);
  await assert.rejects(change(), { statusCode: 400 });
  await User.updateOne({ _id: userId }, { resetRequestedAt: new Date(0) });
  await Promise.all([forgot(auth), forgot(auth)]);
  assert.equal(emails.length, 3);
  payload.otp = emails[2].text.match(/\b\d{6}\b/)[0];
  if (payload.otp !== otp) await assert.rejects(change({ otp }), { statusCode: 400 });
  await User.updateOne({ _id: userId }, { resetExpiresAt: new Date(0) });
  await assert.rejects(change(), { statusCode: 400 });
  await User.updateOne({ _id: userId }, { $set: {
    resetExpiresAt: stored.resetExpiresAt,
    "devAccess.session.hash": "old-grant",
    "devAccess.challenge.value": "old-challenge",
    "devAccess.credential.id": "registered-key",
    "developer.session": { role: "User", key: "old-preview" },
  } });
  const changes = await Promise.allSettled([change(), change()]);
  assert.equal(changes.filter(c => c.status === "fulfilled").length, 1);
  await assert.rejects(change(), { statusCode: 400 });
  const afterReset = await User.findById(userId).select("sessionVersion devAccess developer resetHash resetAttemptsLeft resetExpiresAt").lean();
  assert.equal(afterReset.resetHash, undefined);
  assert.equal(afterReset.resetAttemptsLeft, undefined);
  assert.equal(afterReset.resetExpiresAt, undefined);
  assert.equal(afterReset.sessionVersion, 1);
  assert.equal(afterReset.devAccess.session, undefined);
  assert.equal(afterReset.devAccess.challenge, undefined);
  assert.equal(afterReset.devAccess.credential.id, "registered-key");
  assert.equal(afterReset.developer?.session, undefined);
  await assert.rejects(getAuthUser(), { statusCode: 401 });
  const signIn = require("../src/app/api/auth/login/route.ts").POST;
  await assert.rejects(signIn(auth), { statusCode: 401 });
  credentials.password = payload.password;
  const freshLogin = await signIn(auth);
  assert.equal(freshLogin.status, 200);
  sessionToken = freshLogin.cookies.get("token");
  assert.deepEqual(await getAuthUser(), { userId });
  offline = true;
  const { consumeCode } = require("../src/backend/lib/auth/email.ts");
  const challenges = require("../src/backend/models/SignupChallenge.ts").default;
  const address = "outage@example.test";
  const outageRequest = { json: async () => ({ email: address }) };
  await send(outageRequest);
  await assert.rejects(send(outageRequest), { statusCode: 429 });
  const outageCode = emails.at(-1).text.match(/\d{6}/)[0];
  for (let attempt = 0; attempt < 5; attempt++) {
    await assert.rejects(consumeCode(address, "000000"), { statusCode: 400 });
  }
  await assert.rejects(consumeCode(address, outageCode), { statusCode: 400 });
  await challenges.updateOne({}, { resendAt: new Date(0) });
  await send(outageRequest);
  offline = false;
  const validCode = emails.at(-1).text.match(/\d{6}/)[0];
  const attemptsAtCode = await Promise.allSettled([consumeCode(address, validCode), consumeCode(address, validCode)]);
  assert.equal(attemptsAtCode.filter(a => a.status === "fulfilled").length, 1);
  mock.mock.restore();
  const signupAccess = await getAccess(userId);
  assert.equal(signupAccess.activeDays, 0);
  assert.equal(signupAccess.inTrial, false);
  assert.equal(signupAccess.hasFullAccess, true);
  assert.equal(signupAccess.limited, false);
  await User.updateOne({ _id: userId }, { $set: { role: "member" } });
  assert.deepEqual(await getAccess(userId), signupAccess);
  // Keep testing legacy accounting without assigning a trial to any live role.
  const trial = t.mock.property(require("../src/types/access.ts").playerPlans, "member", "trial");
  assert.equal((await getAccess(userId)).inTrial, true);
  const dates = Array.from({ length: 30 }, (_, i) => "2020-03-" + String(i + 1).padStart(2, "0"));
  const studyDay = reviewDay({ playerColor: "study", reviewedAt: new Date(dates[0]) });
  await Promise.all([recordActivity(userId, studyDay), recordActivity(userId, studyDay)]);
  assert.equal((await getAccess(userId)).activeDays, 1);
  const firstDays = dates.slice(0, 29);
  await Promise.all([...firstDays, ...firstDays].map(day => recordActivity(userId, day)));
  const stillFree = await getAccess(userId);
  assert.equal(stillFree.activeDays, 29);
  assert.equal(stillFree.limited, false);
  await recordActivity(userId, dates[29]);
  await recordActivity(userId, "2020-04-01");
  assert.deepEqual((await User.findById(userId).lean()).trialDays.sort(), dates);
  assert.equal((await getAccess(userId)).limited, true);
  const save = () => Promise.resolve(1);
  const attempts = await Promise.allSettled(Array.from({ length: 7 }, () => withQuota(userId, "reviews", 1, save)));
  assert.equal(attempts.filter(a => a.status === "fulfilled").length, 3);
  assert.ok(attempts.filter(a => a.status === "rejected").every(a => a.reason instanceof LimitError));
  await assert.rejects(withQuota(userId, "imports", 11, save), LimitError);
  await assert.rejects(withQuota(userId, "imports", 1, async () => { throw Error("failed"); }), /failed/);
  await withQuota(userId, "imports", 10, save, result => result);
  assert.deepEqual((await getAccess(userId)).remaining, { reviews: 0, imports: 9, practice: 3 });
  // Match Next's import condition for the ESM-only parser in our CommonJS test loader.
  const hook = require("node:module").registerHooks({
    resolve(specifier, context, next) {
      return next(specifier, specifier === "@echecs/pgn" ? { ...context, conditions: ["node", "import"] } : context);
    },
  });
  t.after(() => hook.deregister());
  const { importPgnGame } = require("../src/backend/lib/games/pgn/importPgnGame.ts");
  const pgn = { json: async () => ({ pgn: '[Event "Test"]\n\n1. e4 e5 *' }) };
  for (let i = 0; i < 9; i++) assert.equal((await importPgnGame(pgn, { userId })).status, 201);
  await assert.rejects(importPgnGame(pgn, { userId }), LimitError);

  const next = require("../src/app/api/puzzles/next/route.ts").GET;
  const complete = require("../src/app/api/puzzles/[puzzleId]/complete/route.ts").POST;
  const visit = async () => (await next({ nextUrl: new URL("http://localhost") }, { userId })).json();
  const { puzzles } = await visit();
  assert.equal(puzzles.filter(p => p.solution).length, 3);
  for (const p of puzzles.slice(0, 3)) {
    const response = await complete({ json: async () => ({ moves: p.solution }) }, { userId }, { params: { puzzleId: p.databaseId } });
    assert.equal(response.status, 200);
  }
  const fourth = puzzles[3];
  const position = await require("../src/backend/models/Puzzle.ts").default.findById(fourth.databaseId);
  const denied = await complete({ json: async () => ({ moves: position.solutionMoves }) }, { userId }, { params: { puzzleId: fourth.databaseId } });
  assert.equal(denied.status, 429);
  assert.equal((await visit()).puzzles[3].locked, true);

  const coach = require("../src/app/api/coach/route.ts").POST;
  const chat = buddy => coach({ json: async () => ({ buddy, question: "Who are you?" }) }, { userId });
  assert.equal((await chat("Ember Fox")).status, 403);
  assert.equal((await chat("ToT")).status, 200);
  const analysis = require("../src/backend/ai/explainOpening.ts");
  t.mock.method(analysis, "explainOpening", async () => ({ overview: "Test" }));
  const explain = require("../src/app/api/openings/explain/route.ts").POST;
  const explainFrench = () => explain({ json: async () => ({
    openingName: "French Defense", ecoRange: "C00", primarySide: "black",
    fen: "rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
    stockfish: { positionEvaluation: 0, possibleMate: null, depth: 20, bestLine: "d4", topMoves: [] },
  }) }, { userId });
  assert.equal((await explainFrench()).status, 403);
  await User.updateOne({ _id: userId }, { $set: { "usage.period": "2020-01-01" } });
  const reset = await visit();
  assert.equal(reset.puzzles[3].locked, undefined);
  assert.equal(reset.puzzles[0].locked, true);
  assert.equal(reset.puzzles.filter(p => p.solution).length, 3);
  await withQuota(userId, "reviews", 1, save);
  assert.deepEqual((await getAccess(userId)).remaining, { reviews: 2, imports: 10, practice: 3 });
  await User.updateOne({ _id: userId }, { $set: { role: "user" } });
  const full = await getAccess(userId);
  assert.equal(full.hasFullAccess, true);
  assert.equal(full.limited, false);
  assert.equal(full.remaining, null);
  for (const feature of ["reviews", "imports", "practice"]) await withQuota(userId, feature, 100, save);
  assert.ok((await visit()).puzzles.filter(p => p.solution).length > 3);
  assert.equal((await explainFrench()).status, 200);
  assert.equal((await chat("Ember Fox")).status, 200);
  assert.equal((await chat("The Eternal Pawn")).status, 200);
  await User.updateOne({ _id: userId }, { $set: { role: "member" } });
  assert.deepEqual((await getAccess(userId)).remaining, { reviews: 2, imports: 10, practice: 3 });
  assert.equal((await chat("The Eternal Pawn")).status, 403);

  // Simulate an account that predates trial tracking with overlapping events
  // and activity older than the profile's 90-day display.
  const legacy = await User.create({ username: "legacy", email: "legacy@example.test", passwordHash: "test", role: "member" });
  const oldId = String(legacy._id);
  const progress = require("../src/backend/models/UserPuzzleProgress.ts").default;
  const studyId = new mongoose.Types.ObjectId();
  const excludedId = new mongoose.Types.ObjectId();
  await require("../src/backend/models/Puzzle.ts").default.collection.insertOne({
    _id: excludedId, userId: legacy._id, source: "mistake", sourceGameId: studyId,
  });
  await progress.collection.insertOne({
    userId: legacy._id, practiceDays: Object.fromEntries(dates.slice(0, 6).map(day => [day, 2])),
    recallDays: { [dates[0]]: 1, [dates[6]]: 1, [dates[12]]: 0 },
    personalSolves: [
      { puzzleId: new mongoose.Types.ObjectId(), solvedAt: new Date(dates[7]) },
      { puzzleId: excludedId, solvedAt: new Date(dates[11]) },
    ],
    dailyCompletions: [{ dateKey: dates[7] }, { dateKey: dates[10] }],
  });
  const gameId = new mongoose.Types.ObjectId();
  await require("../src/backend/models/Game.ts").default.collection.insertMany([
    { _id: gameId, userId: legacy._id }, { _id: studyId, userId: legacy._id },
  ]);
  const completed = { userId: legacy._id, status: "completed",
    analysisVersion: require("../src/backend/lib/game-review/config.ts").ANALYSIS_VERSION };
  await require("../src/backend/models/GameReview.ts").default.collection.insertMany([
    { ...completed, gameId, playerColor: "white", reviewedAt: new Date(dates[8]),
      white: { phases: { opening: { moveCount: 1 } } } },
    { ...completed, gameId: studyId, playerColor: "study", reviewedAt: new Date(dates[9]) },
  ]);
  const restored = await getAccess(oldId, "Asia/Kolkata");
  assert.equal(restored.activeDays, 11);
  assert.equal(restored.limited, false);
  assert.deepEqual((await User.findById(oldId).lean()).trialDays, dates.slice(0, 11));

  // The previous cap could hide later Activity Map events. Retain saved days
  // even if their underlying game is no longer in the player's library.
  const capped = await User.create({ username: "capped", email: "capped@example.test", passwordHash: "test", role: "member",
    trialDays: dates.slice(0, 10) });
  await User.collection.updateOne({ _id: capped._id }, { $unset: { trialHistoryLimit: 1 } });
  await progress.collection.insertOne({ userId: capped._id,
    practiceDays: Object.fromEntries(dates.slice(8, 29).map(day => [day, 3])) });
  const cappedId = String(capped._id);
  const migrated = await Promise.all([getAccess(cappedId), getAccess(cappedId)]);
  assert.ok(migrated.every(access => access.activeDays === 29 && !access.limited));
  const saved = await User.findById(cappedId).lean();
  assert.equal(saved.trialHistoryLimit, 30);
  assert.deepEqual(saved.trialDays, firstDays);
  await recordActivity(cappedId, dates[29]);
  assert.equal((await getAccess(cappedId)).limited, true);

  trial.mock.restore();
  const member = await getAccess(userId);
  assert.equal(member.hasFullAccess, true);
  assert.equal(member.inTrial, false);
  assert.equal(member.limited, false);
  assert.equal(member.remaining, null);
  for (const feature of ["reviews", "imports", "practice"]) await withQuota(userId, feature, 100, save);
  assert.equal((await explainFrench()).status, 200);
  assert.equal((await chat("The Eternal Pawn")).status, 200);

  await t.test("signed-in players can create and play private bots regardless of role and prior usage", async () => {
    const { GET, POST } = require("../src/app/api/custom-bots/route.ts");
    const { initialBot } = require("../src/lib/customBots.ts");
    const { createGame } = require("../src/backend/lib/games/createGame.ts");
    const { loadMastery } = require("../src/backend/lib/games/loadMastery.ts");
    const { bots } = require("../src/lib/bots.ts");
    const send = (userId, body) => POST({ headers: new Headers({ "content-type":"application/json" }),
      json: async () => body }, {userId});
    const list = async userId => (await (await GET({}, {userId})).json()).bots;
    const settings = { ...initialBot, name:bots[0].name, rating:1700 };
    const create = { action:"create", settings };
    assert.equal((await getAccess(cappedId)).hasFullAccess, true);
    assert.equal((await getAccess(oldId)).hasFullAccess, true);
    for (const role of ["member", "user", "dev", "admin"]) {
      await User.updateOne({ _id: cappedId }, { $set: { role } });
      const { bot } = await (await send(cappedId, create)).json();
      assert.equal((await (await send(cappedId, { action: "play", id: bot.id })).json()).bot.name, settings.name);
      await send(cappedId, { action: "delete", id: bot.id });
    }
    await User.updateOne({ _id: cappedId }, { $set: { role: "user" } });
    const {bot} = await (await send(oldId,create)).json();
    await send(oldId,{action:"create",settings:{...settings,name:"Second"}});
    assert.equal((await list(oldId)).length,2);
    assert.deepEqual(await list(cappedId),[]);
    const id = bot.id;
    const update = { action:"update",id,settings:{...settings,rating:3000} };
    for(const request of [update,{action:"play",id},{action:"delete",id}]) {
      await assert.rejects(send(cappedId,request),{statusCode:404});
    }
    await send(oldId,update);
    assert.equal((await (await send(oldId,{action:"play",id})).json()).bot.rating,3000);
    const record = { customId:id,id:require("node:crypto").randomUUID(),bot:0,format:"rapid",
      side:"black",ending:"board",moves:["f2f3","e7e5","g2g4","d8h4"].map(lan=>({lan,ms:500000})) };
    const save = userId => createGame({json:async()=>({botGame:record})},{userId});
    await assert.rejects(save(cappedId),{statusCode:404});
    const match = await (await save(oldId)).json();
    assert.ok(match.id);
    assert.equal(match.mastery,undefined);
    assert.equal((await loadMastery(oldId))[0].wins,0);
    await send(oldId,{action:"delete",id});
    assert.equal((await list(oldId)).length,1);
    await User.updateOne({_id:oldId},{$set:{role:"user"}});
    assert.equal((await list(oldId))[0].name, "Second");
  });
});
