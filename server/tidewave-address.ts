import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { z } from "zod";

const run = promisify(execFile);
const environmentReference = /\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g;

const projectConfig = z.object({
  mcpServers: z.object({
    tidewave: z.object({
      url: z.string(),
      type: z.enum(["http", "streamable-http"]).optional(),
      headers: z.record(z.string(), z.string()).optional(),
      enabled: z.boolean().optional(),
      disabled: z.boolean().optional(),
    }).optional(),
  }),
});

const codexConfig = z.array(z.object({
  name: z.string(),
  enabled: z.boolean(),
  transport: z.object({ url: z.string().optional() }),
}));

type CommandOptions = { cwd: string; env?: NodeJS.ProcessEnv };

async function command(executable: string, args: string[], options: CommandOptions) {
  try {
    const { stdout } = await run(executable, args, { ...options, timeout: 3500, maxBuffer: 262144 });
    return stdout;
  } catch {
    return undefined;
  }
}

async function declaration(cwd: string) {
  const projectDirectories = new Set([
    cwd,
    (await command("git", ["rev-parse", "--show-toplevel"], { cwd }))?.trim(),
  ]);

  for (const directory of projectDirectories) {
    if (!directory) continue;

    const contents = await readFile(join(directory, ".mcp.json"), "utf8").catch(() => undefined);
    if (!contents) continue;

    const result = projectConfig.safeParse(parseJson(contents));
    if (result.success && result.data.mcpServers.tidewave) {
      return { directory, entry: result.data.mcpServers.tidewave };
    }
  }
}

function parseJson(text: string) {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

export function tidewaveUrls(value: string) {
  let endpoint: URL;
  try {
    endpoint = new URL(value);
  } catch {
    return;
  }

  const mcpPath = endpoint.pathname.replace(/\/$/, "");
  if (!["http:", "https:"].includes(endpoint.protocol) || endpoint.username || endpoint.password
    || !mcpPath.endsWith("/tidewave/mcp")) return;

  // Connect lives beside the MCP endpoint, including behind a development proxy with a path prefix.
  const connect = new URL(endpoint);
  connect.pathname = mcpPath.replace(/\/mcp$/, "");
  connect.search = "";
  connect.hash = "";
  return { mcpUrl: endpoint.href, connectUrl: connect.href };
}

export async function reachableConnectPage(connectUrl: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);

  try {
    const page = new URL(connectUrl);
    const path = page.pathname.replace(/\/$/, "");
    if (!["http:", "https:"].includes(page.protocol) || page.username || page.password
      || !path.endsWith("/tidewave")) return;

    page.pathname = `${path}/connect`;
    page.search = "";
    page.hash = "";
    const response = await fetch(page, {
      redirect: "manual",
      signal: controller.signal,
    });
    void response.body?.cancel().catch(() => {});
    if (response.ok) return page.href;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

export async function findTidewaveAddress(cwd: string, launchEnv: NodeJS.ProcessEnv = {}, includeCodex = false) {
  const declared = await declaration(cwd);
  if (!declared && !includeCodex) return;

  const env = { ...process.env, ...launchEnv };
  const configured = await command("codex", ["-C", cwd, "mcp", "list", "--json"], { cwd, env });
  const existing = configured === undefined ? undefined : codexConfig.safeParse(parseJson(configured));
  const manual = existing?.success ? existing.data.find(({ name }) => name === "tidewave") : undefined;
  if (manual) {
    const urls = manual.transport.url && tidewaveUrls(manual.transport.url);
    if (manual.enabled && urls) return { ...urls, source: "codex" as const };
    return;
  }

  if (!declared || declared.entry.disabled || declared.entry.enabled === false) return;
  const { entry, directory } = declared;
  const values = [entry.url, ...Object.values(entry.headers ?? {})];
  const names = new Set(values.flatMap((value) => [...value.matchAll(environmentReference)].map((match) => match[1])));
  const variable = new Map<string, string>();

  await Promise.all([...names].map(async (name) => {
    const value = await command("direnv", ["exec", ".", "printenv", name], { cwd: directory, env });
    const resolved = value?.replace(/\r?\n$/, "") ?? env[name];
    if (resolved !== undefined) variable.set(name, resolved);
  }));
  if ([...names].some((name) => !variable.has(name))) return;

  const expand = (value: string) => value.replace(environmentReference, (_, name: string) => variable.get(name) ?? "");
  const urls = tidewaveUrls(expand(entry.url));
  if (!urls) return;

  const headers = entry.headers && Object.fromEntries(
    Object.entries(entry.headers).map(([name, value]) => [name, expand(value)]),
  );
  return { ...urls, source: "project" as const, headers };
}
