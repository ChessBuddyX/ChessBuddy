/* eslint-disable @typescript-eslint/no-require-imports */
require("./load.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { default: ActionDialog, useConfirmation } = require("../src/app/components/ActionDialog.tsx");
const CopyFen = require("../src/app/components/chess/CopyFen.tsx").default;

function renderWithState(t, component) {
  const state = [];
  let index, result;
  t.mock.method(React, "useState", initial => {
    const i = index++;
    if (!(i in state)) state[i] = initial;
    return [state[i], value => { state[i] = value; }];
  });
  function Screen() {
    index = 0;
    result = component();
    return null;
  }
  return () => {
    renderToStaticMarkup(React.createElement(Screen));
    return result;
  };
}

test("Escape, backdrop and Cancel dismiss pending actions, only confirmation runs them", t => {
  const render = renderWithState(t, () => {
    const state = useConfirmation();
    const dialog = state.confirmation && ActionDialog(state.confirmation.props).props;
    return { ...state, dialog };
  });
  const run = t.mock.fn();
  function open() {
    render().requestConfirmation({ title: "Discard changes?", message: "Unsaved edits will be lost.",
      action: "Discard", danger: true, onConfirm: run });
    return render().confirmation;
  }
  function popup() {
    const element = open();
    assert.equal(element.type, ActionDialog);
    return render().dialog;
  }

  const event = { preventDefault: t.mock.fn(), stopPropagation: t.mock.fn() };
  popup().onCancel(event);
  assert.equal(render().confirmation, null);
  assert.equal(event.stopPropagation.mock.callCount(), 1);
  const dialog = popup();
  const backdrop = {};
  dialog.onClick({ target: {}, currentTarget: backdrop });
  assert.ok(render().confirmation);
  dialog.onClick({ target: backdrop, currentTarget: backdrop });
  assert.equal(render().confirmation, null);
  open().props.onCancel();
  assert.equal(render().confirmation, null);
  assert.equal(run.mock.callCount(), 0);
  open().props.onConfirm();
  assert.equal(render().confirmation, null);
  assert.equal(run.mock.callCount(), 1);
});

test("Copy FEN opens a selectable in-app fallback only if clipboard access fails", async t => {
  const fen = "8/8/8/4k3/8/8/8/4K3 w - - 0 1";
  const render = renderWithState(t, () => CopyFen({ fen }).props.children);
  const writeText = t.mock.fn(async () => {});
  const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  t.after(() => {
    if (original) Object.defineProperty(navigator, "clipboard", original);
    else delete navigator.clipboard;
  });
  await render()[0].props.onClick();
  assert.equal(writeText.mock.calls[0].arguments[0], fen);
  assert.equal(render()[0].props.children, "FEN copied");
  writeText.mock.mockImplementation(async () => { throw new Error("Denied"); });
  await render()[0].props.onClick();
  const [button, dialog] = render();
  assert.equal(button.props.children, "Copy FEN");
  assert.equal(dialog.type, ActionDialog);
  const input = dialog.props.children;
  assert.equal(input.props.value, fen);
  assert.equal(input.props.readOnly, true);
  const select = t.mock.fn();
  input.props.onFocus({ currentTarget: { select } });
  assert.equal(select.mock.callCount(), 1);
  dialog.props.onCancel();
  assert.ok(!render()[1]);
});
