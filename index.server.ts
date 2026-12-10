import type { PluginServerContext } from "@getpaseo/plugin/server";
import { findTidewaveConnection } from "./shared/connection";
import { findTidewaveAddress } from "./server/tidewave-address";
import { inspectionSource, prepareInspectionAttachment } from "./shared/attachment";

export default function contribute(server: PluginServerContext) {
  server.handle(inspectionSource.search, ({ query }) => {
    const attachment = prepareInspectionAttachment(query);
    return { items: attachment ? [attachment.item] : [] };
  });

  server.handle(findTidewaveConnection, async ({ workspaceId }, { paseo }) => {
    const workspace = paseo.workspaces.ref(workspaceId);
    const directory = workspace.directory ?? (await workspace.refresh())?.workspaceDirectory;
    if (!directory) return {};

    const result = await findTidewaveAddress(directory, {}, true);
    return { url: result?.connectUrl };
  });

  server.addHook("agent.open.before", async ({ request }) => {
    if (request.provider !== "codex" || request.purpose !== "interactive") return;

    const result = await findTidewaveAddress(request.cwd, request.env);
    if (result?.source !== "project") return;

    return {
      ...request,
      mcpServers: {
        ...request.mcpServers,
        "tidewave-workspace": { type: "http", url: result.mcpUrl, headers: result.headers },
      },
    };
  });

  return () => {};
}
