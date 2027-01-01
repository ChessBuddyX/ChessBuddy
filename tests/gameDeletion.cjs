/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { toast } = require("react-hot-toast");
const { api } = require("../src/app/apiClient.ts");
const { onGameDeleted, gameDeleted } = require("../src/app/gameDeletion.ts");
const Dialog = require("../src/app/(main)/games/DeleteGameDialog.tsx").default;

test("the in-app dialog names the game, explains what is deleted and defaults to Cancel", () => {
  const html = renderToStaticMarkup(React.createElement(Dialog, {
    title: "You vs Frostwing", cancel() {}, confirm() {},
  }));
  assert.match(html, /<dialog .*aria-labelledby="delete-game-title"/);
  assert.match(html, /You vs Frostwing/);
  assert.match(html, /review, personal puzzles, and related statistics/);
  assert.match(html, /<button[^>]*autofocus[^>]*>Cancel<\/button>.*>Delete game<\/button>/i);
});

function find(node, match) {
  if (!React.isValidElement(node)) return;
  if (match(node)) return node.props;
  for (const child of React.Children.toArray(node.props.children)) {
    const result = find(child, match);
    if (result) return result;
  }
}

test("cancel, concurrent deletes, rollback, and late library refreshes stay independent", async t => {
  const navigation = require.resolve("next/navigation");
  const original = require(navigation);
  require.cache[navigation].exports = { ...original, useRouter: () => ({}) };
  t.after(() => { require.cache[navigation].exports = original; });
  require.extensions[".css"] = () => {};
  const Library = require("../src/app/(main)/games/page.tsx").default().props.children.type;
  const list = [{ id: "a", title: "First" }, { id: "b", title: "Second" }];
  const pending = new Map();
  t.mock.method(api, "get", async () => ({ data: { games: list } }));
  t.mock.method(api, "delete", url => new Promise((resolve, reject) => pending.set(url, { resolve, reject })));
  const errors = t.mock.method(toast, "error", () => {});
  const confirmed = [];
  t.after(onGameDeleted(id => confirmed.push(id)));

  // Keep the library's hooks across renders and drive its actual click handlers.
  const state = [];
  let index, mounted, view;
  t.mock.method(React, "useState", initial => {
    const key = index++;
    if (!mounted) state[key] = typeof initial === "function" ? initial() : initial;
    return [state[key], next => { state[key] = typeof next === "function" ? next(state[key]) : next; }];
  });
  t.mock.method(React, "useRef", initial => state[index++] ??= { current: initial });
  t.mock.method(React, "useEffect", effect => { if (!mounted) t.after(effect()); });
  function Screen() {
    index = 0;
    view = Library();
    mounted = true;
    return null;
  }
  function render() {
    renderToStaticMarkup(React.createElement(Screen));
    return view;
  }
  const button = name => find(render(), item => item.props["aria-label"] === "Delete " + name);
  const dialog = () => find(render(), item => item.type === Dialog);
  const latest = () => find(render(), item => item.type === "p" && item.props.title)?.title;
  render();
  await new Promise(resolve => setImmediate(resolve));
  button("First").onClick();
  dialog().cancel();
  assert.equal(pending.size, 0);
  assert.equal(latest(), "First");

  button("First").onClick();
  const first = dialog().confirm();
  assert.equal(dialog(), undefined);
  assert.equal(button("First"), undefined);
  assert.equal(latest(), "Second");
  button("Second").onClick();
  const second = dialog().confirm();
  assert.equal(latest(), undefined);
  assert.deepEqual(confirmed, []);
  pending.get("/api/games/b").resolve({ data: { success: true } });
  await second;
  assert.deepEqual(confirmed, ["b"]);
  await find(render(), item => item.props.onImported).onImported();
  assert.equal(latest(), undefined);
  pending.get("/api/games/a").reject(new Error("Offline"));
  await first;
  assert.equal(latest(), "First");
  assert.equal(button("Second"), undefined);
  assert.equal(errors.mock.callCount(), 1);
  button("First").onClick();
  const retry = dialog().confirm();
  pending.get("/api/games/a").resolve({ data: { success: false } });
  await retry;
  assert.equal(latest(), "First");
  assert.deepEqual(confirmed, ["b"]);
  button("First").onClick();
  gameDeleted("a");
  assert.equal(dialog(), undefined);
  assert.equal(latest(), undefined);
});
