import type { PluginWorkspaceLayout, PluginWorkspaceLayoutState } from "@getpaseo/plugin/client";

export function connectTabKeys(hostId: string, workspaceId: string, agentId: string) {
  const workspaceKey = `paseo-tidewave:connect:${JSON.stringify([hostId, workspaceId])}`;
  const bindingKey = `${workspaceKey}:agent:${agentId}`;
  return { paneKey: `${workspaceKey}:pane`, bindingKey };
}

export function findConnectTab({ tabs }: PluginWorkspaceLayoutState, browserTabId: string | null) {
  return tabs.find(({ id, panelId }) => id === browserTabId && panelId === "paseo/browser");
}

export function followConnectTab(
  layout: PluginWorkspaceLayout,
  browserTabId: string | null,
  agentTabId: string,
  reopenClosed = false,
) {
  if (!browserTabId) return false;

  const state = layout.get();
  const browser = findConnectTab(state, browserTabId);
  // A saved tab that is gone was already opened. Respect its closure on future agent switches.
  if (!browser) return !reopenClosed;

  const agent = state.tabs.find(({ id }) => id === agentTabId);
  if (!browser.paneId || !agent?.paneId || browser.paneId === agent.paneId) return true;
  if (state.panes.find(({ id }) => id === browser.paneId)?.activeTabId === browser.id) return true;

  layout.focus(browser.id);
  layout.focus(agent.id);
  return true;
}
