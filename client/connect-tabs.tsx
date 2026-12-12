import {
  useRpc,
  useSettings,
  useWorkspaceLayout,
  type PluginComposerPillItemProps,
  type PluginWorkspacePanelProps,
} from "@getpaseo/plugin/client";
import { ComposerPill, useToast } from "@getpaseo/plugin/client/ui";
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { checkTidewaveConnect, findTidewaveConnection } from "../shared/connection";
import { connectPreferences } from "../shared/connect-preferences";
import { connectTabKeys, findConnectTab, followConnectTab } from "./connect-layout";

export const connectLauncherId = "connect-launcher";
export const connectLauncherParams = z.object({
  url: z.string(),
  agentTabId: z.string(),
  paneKey: z.string(),
  bindingKey: z.string(),
  trigger: z.enum(["automatic", "manual"]).default("automatic"),
});

type LauncherParams = z.output<typeof connectLauncherParams>;

function readBinding(key: string) {
  return globalThis.localStorage?.getItem(key) ?? null;
}

function saveBinding(key: string, id: string) {
  globalThis.localStorage?.setItem(key, id);
}

export function ConnectControl(props: PluginComposerPillItemProps) {
  const electron = globalThis.navigator?.userAgent.includes("Electron/");
  if (props.layout.compact || !electron) return null;

  return <DesktopConnectControl {...props} />;
}

function DesktopConnectControl({
  host,
  workspaceId,
  agentId,
}: PluginComposerPillItemProps) {
  const workspaceLayout = useWorkspaceLayout(workspaceId);
  const focusedAgentTabId = useWorkspaceLayout(workspaceId, ({ tabs, focusedTabId }) =>
    tabs.find(({ id, panelId, params }) =>
      id === focusedTabId && panelId === "paseo/agent" && params.agentId === agentId,
    )?.id,
  );
  const resolveConnection = useRpc(findTidewaveConnection);
  const checkConnect = useRpc(checkTidewaveConnect);
  const [browserUrl, setBrowserUrl] = useState<string>();
  const toast = useToast();
  const preferences = useSettings(connectPreferences);
  const autoOpen = preferences.status === "ready" && preferences.values.autoOpen;
  const showButton = preferences.status === "ready" && preferences.values.showButton;
  const shouldCheckConnect = autoOpen || showButton;
  const { paneKey, bindingKey } = connectTabKeys(host.id, workspaceId, agentId);
  const hasConnectTab = useWorkspaceLayout(workspaceId, (state) =>
    Boolean(findConnectTab(state, readBinding(bindingKey))),
  );

  useEffect(() => {
    setBrowserUrl(undefined);
    if (!shouldCheckConnect) return;

    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function probe(connectUrl: string) {
      const result = await checkConnect({ connectUrl }).catch(() => undefined);
      if (!active) return;

      setBrowserUrl(result?.url);
      timer = setTimeout(() => void probe(connectUrl), 5000);
    }

    void resolveConnection({ workspaceId }).then(
      ({ url }) => {
        if (active && url) void probe(url);
      },
      () => {},
    );

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [checkConnect, resolveConnection, shouldCheckConnect, workspaceId]);

  const showConnect = useCallback(async (
    agentTabId: string,
    trigger: LauncherParams["trigger"],
    isCurrent: () => boolean,
  ) => {
    const manual = trigger === "manual";
    if (followConnectTab(workspaceLayout, readBinding(bindingKey), agentTabId, manual)) return;

    const url = manual ? (await resolveConnection({ workspaceId, browserTab: true })).url : browserUrl;
    const state = workspaceLayout.get();
    if (!isCurrent() || state.focusedTabId !== agentTabId) return;
    if (!url) {
      if (manual) toast.error("Tidewave Connect is unavailable for this workspace.");
      return;
    }
    if (followConnectTab(workspaceLayout, readBinding(bindingKey), agentTabId, manual)) return;

    const agentPaneId = state.tabs.find(({ id }) => id === agentTabId)?.paneId;
    if (!agentPaneId) return;

    const paneId = readBinding(paneKey);
    const rightPane = state.panes.find(({ id }) => id === paneId && id !== agentPaneId);
    // Paseo exposes the desktop browser opener to panels, so hand off to a temporary panel.
    workspaceLayout.open(
      { panelId: connectLauncherId, params: { url, agentTabId, paneKey, bindingKey, trigger } },
      {
        placement: rightPane
          ? { type: "pane", paneId: rightPane.id }
          : { type: "split", paneId: agentPaneId, side: "right" },
      },
    );
  }, [bindingKey, browserUrl, paneKey, resolveConnection, toast, workspaceId, workspaceLayout]);

  useEffect(() => {
    if (!autoOpen || !focusedAgentTabId) return;
    let active = true;
    void showConnect(focusedAgentTabId, "automatic", () => active)
      .catch((error) => console.warn("Could not open Tidewave Connect.", error));
    return () => { active = false; };
  }, [autoOpen, focusedAgentTabId, showConnect]);

  async function openManually() {
    const agent = workspaceLayout.get().tabs.find(({ panelId, params }) =>
      panelId === "paseo/agent" && params.agentId === agentId,
    );
    if (!agent) return;
    if (workspaceLayout.get().focusedTabId !== agent.id) workspaceLayout.focus(agent.id);

    try {
      await showConnect(agent.id, "manual", () => true);
    } catch {
      toast.error("Could not open Tidewave Connect.");
    }
  }

  if (!showButton || !browserUrl || hasConnectTab) return null;
  return <ComposerPill icon="ScanEye" label="Tidewave" title="Open Tidewave Connect" onPress={openManually} />;
}

export function ConnectLauncher({
  navigation,
  params,
  tab,
  workspaceId,
}: PluginWorkspacePanelProps<LauncherParams>) {
  const layout = useWorkspaceLayout(workspaceId);
  const preferences = useSettings(connectPreferences);
  const autoOpen = preferences.status === "ready" ? preferences.values.autoOpen : null;
  const launcherId = tab.id;

  useEffect(() => {
    const { agentTabId, bindingKey, paneKey, url, trigger } = params;
    const manual = trigger === "manual";
    if (!manual && autoOpen === null) return;

    const { focusedTabId, tabs } = layout.get();
    if (focusedTabId !== launcherId) {
      layout.close(launcherId);
      return;
    }

    const launcherPaneId = tabs.find(({ id }) => id === launcherId)?.paneId;
    try {
      if ((!manual && !autoOpen) || !launcherPaneId || !navigation?.openBrowser) return;
      navigation.openBrowser({ workspaceId, url });

      const browser = layout.get().tabs.find(({ id, panelId }) =>
        panelId === "paseo/browser" && !tabs.some((existing) => existing.id === id),
      );
      if (!browser) return;

      if (browser.paneId !== launcherPaneId) {
        layout.move(browser.id, { type: "pane", paneId: launcherPaneId });
      }
      saveBinding(bindingKey, browser.id);
      saveBinding(paneKey, launcherPaneId);
      layout.focus(browser.id);
    } catch (error) {
      console.warn("Could not place the Tidewave Connect browser tab.", error);
    } finally {
      layout.close(launcherId);
      layout.focus(agentTabId);
    }
  }, [autoOpen, launcherId, layout, navigation, params, workspaceId]);

  return null;
}
