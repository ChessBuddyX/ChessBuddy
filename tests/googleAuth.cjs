/* eslint-disable @typescript-eslint/no-require-imports */
// Uses an isolated MongoDB and simulated Google, email and key endpoints.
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
test("Google callbacks use the same accounts and sessions as email sign-in", { skip: !installed, timeout: 100000 }, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chessbuddy-google-"));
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
  await mongoose.connect("mongodb://127.0.0.1:" + port + "/google_test", { serverSelectionTimeoutMS: 10000 });
  assert.equal(mongo.exitCode, null);
  const origin = "https://local.test";
  const callback = origin + "/api/auth/callback/google";
  Object.assign(process.env, { GOOGLE_ID: "test.google", GOOGLE_SECRET: "test-secret",
    APP_URL: origin, JWT_SECRET: "local-test-session-secret" });
  const { createHash } = require("node:crypto");
  const { NextRequest } = require("next/server");
  const { generateKeyPair, exportJWK, SignJWT, jwtVerify } = require("jose");
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const key = { ...await exportJWK(publicKey), kid: "test", alg: "RS256" };
  const email = require("../src/backend/lib/auth/email.ts");
  const send = t.mock.method(email,"sendCode",async()=>{});
  t.mock.method(email,"consumeCode",async(address,code)=>{
    if (!["outside@example.org", "email.first@gmail.com"].includes(address) || code !== "123456") throw Error("Invalid code");
  });
  let claims, issued, exchanges=0;
  t.mock.method(globalThis, "fetch", async (url,options) => {
    if (String(url) === "https://www.googleapis.com/oauth2/v3/certs") return Response.json({ keys:[key] });
    assert.equal(String(url),"https://oauth2.googleapis.com/token");
    exchanges++;
    const params = options.body;
    assert.equal(params.get("redirect_uri"),callback);
    assert.equal(params.get("client_secret"),process.env.GOOGLE_SECRET);
    assert.equal(createHash("sha256").update(params.get("code_verifier")).digest("base64url"),
      issued.get("code_challenge"));
    const token = await new SignJWT({email_verified:true,nonce:issued.get("nonce"),...claims})
      .setProtectedHeader({alg:"RS256",kid:"test"}).setAudience(process.env.GOOGLE_ID)
      .setIssuer("https://accounts.google.com").setIssuedAt().setExpirationTime("5m").sign(privateKey);
    return Response.json({id_token:token});
  });

  const { POST:start } = require("../src/app/api/auth/google/route.ts");
  const { GET:finish, POST:verify } = require("../src/app/api/auth/callback/google/route.ts");
  const User = require("../src/backend/models/User.ts").default;
  await User.init();
  const cookie = res => "cb-google-flow=" + res.cookies.get("cb-google-flow").value;
  const destination = res => new URL(res.headers.get("location"));
  const post = (url,values,extra={}) => new NextRequest(url,{
    method:"POST",headers:{origin,...extra},body:new URLSearchParams(values),
  });
  async function begin(next="/puzzles?tab=rush",mode="signup") {
    const res = await start(post(origin+"/api/auth/google",{mode,next,timeZone:"Asia/Kolkata"}));
    assert.equal(res.status,303);
    const url = destination(res);
    assert.equal(url.origin,"https://accounts.google.com");
    issued=url.searchParams;
    assert.equal(issued.get("redirect_uri"),callback);
    assert.equal(issued.get("code_challenge_method"),"S256");
    assert.equal(issued.has("client_secret"),false);
    assert.ok(issued.get("nonce") && issued.get("state"));
    assert.ok(res.cookies.get("cb-google-flow").httpOnly);
    return cookie(res);
  }
  async function signIn(identity,next,mode) {
    const flow = await begin(next,mode);
    claims = identity;
    return finish(new NextRequest(callback+"?code=sample&state="+issued.get("state"),{headers:{cookie:flow}}));
  }
  async function session(res) {
    assert.equal(res.cookies.get("cb-google-flow").value,"");
    assert.equal(res.cookies.get("cb-guest").value,"");
    assert.equal(res.cookies.get("cb-simulation").value,"");
    const token = res.cookies.get("token");
    assert.ok(token?.httpOnly);
    return (await jwtVerify(token.value, new TextEncoder().encode(process.env.JWT_SECRET))).payload;
  }

  const identity = {sub:"g1",email:"First.User@gmail.com",name:"Test Player"};
  const forged = await start(post(origin+"/api/auth/google",{},{origin:"https://other.test"}));
  assert.equal(forged.status,403);
  const invalid = await finish(new NextRequest(callback+"?code=sample&state=wrong",{headers:{cookie:await begin()}}));
  assert.equal(destination(invalid).searchParams.get("google"),"expired");
  assert.equal(exchanges,0);
  for (const bad of [{nonce:"wrong"},{email_verified:false},{azp:"other"}]) {
    assert.equal((await signIn({...identity,...bad})).cookies.has("token"),false);
  }
  assert.equal(await User.countDocuments(),0);

  const first = await signIn(identity);
  assert.equal(destination(first).href,origin+"/puzzles?tab=rush");
  const {userId}=await session(first);
  const account = await User.findById(userId).select("+passwordHash +googleSubject").lean();
  assert.equal(account.role,"user");
  assert.equal(account.username,"testplayer");
  assert.equal(account.email,"first.user@gmail.com");
  assert.equal(account.googleSubject,"g1");
  assert.equal(Object.hasOwn(account, "passwordHash"), false);
  assert.ok(account.emailVerifiedAt && account.timeZone);
  const repeat = await signIn({...identity,email:"different@gmail.com"},"//other.test");
  assert.equal(destination(repeat).origin,origin);
  assert.equal((await session(repeat)).userId,userId);
  assert.equal(await User.countDocuments(),1);

  // First password setup must keep Google linked and use the original player.
  t.mock.method(require("next/server"), "connection", async () => {});
  const login = require("../src/app/api/auth/login/route.ts").POST;
  const forgot = require("../src/app/api/auth/forgot-password/route.ts").POST;
  const reset = require("../src/app/api/auth/reset-password/route.ts").POST;
  const delivery = t.mock.method(email, "sendEmail", async () => {});
  const request = values => new NextRequest(origin, {method:"POST",
    body: JSON.stringify({ email: identity.email, ...values })});
  const password = "firstLocalPassword";
  assert.equal((await login(request({ password }))).status, 401);
  assert.equal((await forgot(request({}))).status, 200);
  assert.equal(delivery.mock.callCount(), 1);
  const [recipient, , body] = delivery.mock.calls[0].arguments;
  assert.equal(recipient, account.email);
  const otp = body.match(/\b\d{6}\b/)[0];
  assert.equal((await reset(request({ otp, password, confirmPassword: password }))).status, 200);
  const manual = await login(request({ password }));
  assert.equal(manual.status, 200);
  assert.equal((await manual.json()).user.id, userId);
  const again = await session(await signIn(identity));
  assert.equal(again.userId, userId);
  assert.equal(again.sessionVersion, 1);
  assert.equal((await login(request({ password }))).status, 200);
  assert.equal(await User.countDocuments(), 1);
  const afterReset = await User.findById(userId).select("+googleSubject +passwordHash").lean();
  assert.equal(afterReset.googleSubject, identity.sub);
  assert.equal(afterReset.username, account.username);
  assert.ok(afterReset.passwordHash);

  // A verified email signup keeps its original password, username and ID
  // when the player later chooses Google from the login page.
  const signup = require("../src/app/api/auth/signup/route.ts").POST;
  const credentials = { email: " Email.First@Gmail.com ", password: "localPassword123" };
  const created = await signup(request({ ...credentials, username: "emailplayer",
    confirmPassword: credentials.password, otp: "123456" }));
  assert.equal(created.status, 201);
  const { user: local } = await created.json();
  const localLogin = async () => (await (await login(request(credentials))).json()).user;
  assert.equal((await localLogin()).id, local.id);
  const google = { sub: "email-first", email: "EMAIL.first@gmail.com", name: "Different Name" };
  const fromGoogle = await session(await signIn(google, "/dashboard", "login"));
  assert.equal(fromGoogle.userId, local.id);
  assert.equal((await localLogin()).id, local.id);
  const samePlayer = await User.findById(local.id).select("+googleSubject");
  assert.equal(samePlayer.googleSubject, google.sub);
  assert.equal(samePlayer.username, "emailplayer");
  assert.equal(await User.countDocuments({ email: local.email }), 1);

  // Simulate the duplicate email MongoDB reports when the password signup
  // commits between the Google upsert's lookup and insert.
  const concurrent = { sub: "concurrent", email: "concurrent@gmail.com" };
  let winner;
  t.mock.method(User.collection, "findOneAndUpdate", async () => {
    winner = await User.create({ email: concurrent.email, username: "raceplayer", passwordHash: afterReset.passwordHash });
    throw Object.assign(new Error("Duplicate email"), { code: 11000, keyPattern: { email: 1 } });
  }, { times: 1 });
  const resolved = await session(await signIn(concurrent));
  assert.equal(resolved.userId, winner.id);
  assert.equal((await User.findById(winner.id).select("+googleSubject")).googleSubject, concurrent.sub);
  assert.equal(await User.countDocuments({ email: concurrent.email }), 1);

  const noName = await signIn({ sub:"no-name", email:"Chess.Fan+play@gmail.com" });
  const fallback = await User.findById((await session(noName)).userId);
  assert.equal(fallback.username, "chessfan");
  const parts = await signIn({ sub:"parts", email:"parts@gmail.com", given_name:"Renée", family_name:"Lee" });
  assert.equal((await User.findById((await session(parts)).userId)).username, "reneelee");

  const other = await signIn({ ...identity, sub:"g2",email:"another@gmail.com" });
  const collision = await User.findById((await session(other)).userId);
  assert.match(collision.username,/^testplayer_[0-9a-f]{6}$/);
  const conflict = await signIn({...identity,sub:"g3"});
  assert.equal(conflict.cookies.has("token"),false);
  const original = await User.create({username:"saved",role:"member",passwordHash:"old",email:"member@example.org",sessionVersion:7});
  const linked = await signIn({sub:"g4",email:original.email,hd:"example.org"});
  const logged = await session(linked);
  assert.equal(logged.userId,original.id);
  assert.equal(logged.sessionVersion,7);
  const saved = await User.findById(original.id).select("+passwordHash +googleSubject");
  assert.equal(saved.role,"member");
  assert.equal(saved.passwordHash,"old");
  assert.equal(saved.googleSubject,"g4");
  assert.equal(send.mock.callCount(),0);

  const challenge = await signIn({sub:"g5",email:"outside@example.org"});
  assert.equal(destination(challenge).searchParams.get("google"),"verify");
  assert.equal(send.mock.callCount(),1);
  const headers = {cookie:cookie(challenge)};
  const wrong = await verify(post(callback,{otp:"111111"},headers));
  assert.equal(destination(wrong).searchParams.get("google"),"retry");
  assert.equal(wrong.headers.has("set-cookie"),false);
  const verified = await verify(post(callback,{otp:"123456"},headers));
  assert.ok((await session(verified)).userId);
});
