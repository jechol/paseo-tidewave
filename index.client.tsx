import { openExternalUrl, type PluginClientContext } from "@getpaseo/plugin/client";
import { ConnectSettings } from "./client/connect-settings";
import { ConnectControl, ConnectLauncher, connectLauncherId, connectLauncherParams } from "./client/connect-tabs";
import { findTidewaveConnection } from "./shared/connection";
import { InspectionAgentDraft, InspectionComposer } from "./client/inspection-composer";
import { inspectionSource } from "./shared/attachment";
import { InspectionCard } from "./client/inspection-card";
import { inspectionSchema, parseInspection } from "./shared/inspection";

const cardKind = "inspection-card";

export default function contribute(client: PluginClientContext) {
  const removeConnectSettings = client.addSettingsScreen({
    id: "connect",
    title: "Tidewave Connect",
    icon: "ScanEye",
    Component: ConnectSettings,
  });
  const removeConnectLauncher = client.addWorkspacePanel({
    id: connectLauncherId,
    title: "Tidewave Connect",
    icon: "ScanEye",
    params: connectLauncherParams,
    Component: ConnectLauncher,
  });
  const removeAutoConnect = client.addComposerPillItem({
    id: "connect-on-agent-focus",
    title: "Tidewave Connect",
    Component: ConnectControl,
  });
  const removeConnect = client.addCommandCenterItem({
    id: "tidewave-connect",
    title: "Tidewave Connect 열기",
    icon: "ScanEye",
    context: "workspace",
    async onSelect({ workspace, rpc }) {
      const connection = await rpc(findTidewaveConnection, { workspaceId: workspace.id });
      if (!connection.url) {
        throw new Error("이 workspace의 Tidewave 주소를 찾지 못했어요. 프로젝트의 .mcp.json 또는 Codex MCP 설정을 확인하세요.");
      }

      await openExternalUrl(connection.url);
    },
  });
  const removeSource = client.addAttachmentSource(inspectionSource);
  // Paseo can unmount composer items when the controls collapse into a sheet.
  const removeInspectionAgentDraft = client.addComposerPillItem({
    id: "tidewave-draft-inspection",
    title: "Tidewave Inspector",
    Component: InspectionAgentDraft,
  });
  const removeComposer = client.addComposerItem({
    id: "tidewave-preview",
    Component: InspectionComposer,
  });
  const removeRenderer = client.addTimelineRenderer({
    kind: cardKind,
    version: 1,
    schema: inspectionSchema,
    Component: InspectionCard,
  });
  const removeTransformer = client.addTimelineTransformer({
    id: cardKind,
    query: { itemType: "user_message" },
    transform({ item }) {
      if (item.images?.length) return;
      const data = parseInspection(item.text);
      if (data) return { items: [{ type: "plugin", kind: cardKind, version: 1, data }] };
    },
  });

  return () => {
    removeTransformer();
    removeRenderer();
    removeComposer();
    removeInspectionAgentDraft();
    removeSource();
    removeConnect();
    removeAutoConnect();
    removeConnectLauncher();
    removeConnectSettings();
  };
}
