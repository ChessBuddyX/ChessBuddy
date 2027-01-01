/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const mongoose = require("mongoose");

function loadConnector(instance) {
  const mongooseModule = require.cache[require.resolve("mongoose")];
  const path = require.resolve("../src/backend/lib/mongodb.ts");
  const original = mongooseModule.exports;
  try {
    mongooseModule.exports = instance;
    delete require.cache[path];
    return require(path).connectDB;
  } finally {
    mongooseModule.exports = original;
    delete require.cache[path];
  }
}

test("dashboard queries use the current Mongoose connection across reloads and retries", async (t) => {
  const uri = process.env.MONGODB_URI;
  process.env.MONGODB_URI = "mongodb://localhost/test";
  t.after(() => {
    if (uri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = uri;
  });

  const first = new mongoose.Mongoose();
  const connect = t.mock.method(first, "connect", async () => {
    await Promise.resolve();
    first.connection.readyState = 1;
    return first;
  });
  const open = loadConnector(first);
  await Promise.all([open(), loadConnector(first)()]);
  await open();
  assert.equal(connect.mock.callCount(), 1);

  const second = new mongoose.Mongoose();
  t.mock.method(second, "connect", async () => second);
  assert.equal(await loadConnector(second)(), second);

  first.connection.readyState = 0;
  connect.mock.mockImplementationOnce(async () => { throw new Error("offline"); });
  await assert.rejects(open(), /offline/);
  assert.equal(await open(), first);
  assert.equal(connect.mock.callCount(), 3);
});
