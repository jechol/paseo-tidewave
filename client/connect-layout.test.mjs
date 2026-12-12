import assert from "node:assert/strict";
import test from "node:test";
import { connectTabKeys, findConnectTab, followConnectTab } from "./connect-layout.ts";

test("agent tabs have distinct browsers in the same workspace pane", () => {
  const first = connectTabKeys("host", "workspace", "first");
  const second = connectTabKeys("host", "workspace", "second");
  assert.notEqual(first.bindingKey, second.bindingKey);
  assert.equal(first.paneKey, second.paneKey);
  assert.notEqual(
    first.bindingKey,
    connectTabKeys("other-host", "workspace", "first").bindingKey,
  );
});

test("reveals the paired browser while keeping the selected agent focused", () => {
  const tabs = [
    { id: "agent", paneId: "left", panelId: "paseo/agent" },
    { id: "other-browser", paneId: "right", panelId: "paseo/browser" },
    { id: "browser", paneId: "right", panelId: "paseo/browser" },
  ];
  const panes = [
    { id: "left", activeTabId: "agent" },
    { id: "right", activeTabId: "other-browser" },
  ];
  const focused = [];
  const layout = {
    get: () => ({ tabs, panes }),
    focus(id) {
      focused.push(id);
      const tab = tabs.find((tab) => tab.id === id);
      panes.find((pane) => pane.id === tab.paneId).activeTabId = id;
    },
  };

  assert.equal(followConnectTab(layout, "browser", "agent"), true);
  assert.deepEqual(focused, ["browser", "agent"]);
  assert.equal(panes[1].activeTabId, "browser");

  assert.equal(followConnectTab(layout, "browser", "agent"), true);
  assert.deepEqual(focused, ["browser", "agent"]);
});

test("closing a Connect tab prevents auto-opening but allows manual reopening", () => {
  const layout = {
    get: () => ({ tabs: [], panes: [] }),
    focus: () => assert.fail("A missing tab cannot be focused"),
  };
  assert.equal(followConnectTab(layout, null, "agent"), false);
  assert.equal(followConnectTab(layout, "closed-browser", "agent"), true);
  assert.equal(followConnectTab(layout, "closed-browser", "agent", true), false);
});

test("only the current agent's open Connect tab hides its button", () => {
  const browser = { id: "connect", paneId: "right", panelId: "paseo/browser" };
  const otherBrowser = { ...browser, id: "other-connect" };
  assert.equal(findConnectTab({ tabs: [otherBrowser, browser] }, "connect"), browser);
  assert.equal(findConnectTab({ tabs: [otherBrowser] }, "connect"), undefined);
  assert.equal(findConnectTab({ tabs: [otherBrowser] }, null), undefined);
});
