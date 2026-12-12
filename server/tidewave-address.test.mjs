import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { findTidewaveAddress, reachableConnectPage, tidewaveUrls } from "./tidewave-address.ts";

async function project(t, server) {
  const directory = await mkdtemp(join(tmpdir(), "tidewave-address-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await writeFile(join(directory, ".mcp.json"), JSON.stringify({ mcpServers: server ? { tidewave: server } : {} }));
  return directory;
}

test("reads an explicitly configured address in a project with no Bard conventions", async (t) => {
  const directory = await project(t, { type: "http", url: "http://127.0.0.1:4715/tidewave/mcp" });
  const result = await findTidewaveAddress(directory);
  assert.equal(result.source, "project");
  assert.equal(result.mcpUrl, "http://127.0.0.1:4715/tidewave/mcp");
  assert.equal(result.connectUrl, "http://127.0.0.1:4715/tidewave");
});

test("resolves the same URL declaration independently for each workspace", async (t) => {
  const declaration = { url: "http://localhost:${TIDEWAVE_TEST_PORT}/tidewave/mcp" };
  const [first, second] = await Promise.all([project(t, declaration), project(t, declaration)]);
  const addresses = await Promise.all([
    findTidewaveAddress(first, { TIDEWAVE_TEST_PORT: "4717" }),
    findTidewaveAddress(second, { TIDEWAVE_TEST_PORT: "4719" }),
  ]);
  assert.deepEqual(addresses.map((address) => new URL(address.mcpUrl).port), ["4717", "4719"]);
});

test("keeps an explicitly configured Codex server and respects its disabled state", async (t) => {
  const directory = await project(t, { url: "http://localhost:4721/tidewave/mcp" });
  const tools = join(directory, "bin");
  await mkdir(tools);
  const listScript = (enabled) => "#!/bin/sh\nprintf '%s\\n' '" + JSON.stringify([{
    name: "tidewave", enabled, transport: { url: "http://localhost:4777/tidewave/mcp" },
  }]) + "'\n";
  const executable = join(tools, "codex");
  const env = { PATH: tools + ":" + process.env.PATH };
  await writeFile(executable, listScript(true), { mode: 0o755 });
  assert.deepEqual(await findTidewaveAddress(directory, env), {
    mcpUrl: "http://localhost:4777/tidewave/mcp",
    connectUrl: "http://localhost:4777/tidewave",
    source: "codex",
  });
  await writeFile(executable, listScript(false));
  assert.equal(await findTidewaveAddress(directory, env), undefined);
});

test("leaves projects without a declaration or a resolved port out of discovery", async (t) => {
  const missing = await project(t);
  const unresolved = await project(t, { url: "http://localhost:${TIDEWAVE_TEST_MISSING_PORT}/tidewave/mcp" });
  assert.equal(await findTidewaveAddress(missing), undefined);
  assert.equal(await findTidewaveAddress(unresolved), undefined);
});

test("keeps reverse proxy prefixes and does not put MCP query options on the browser URL", () => {
  assert.deepEqual(tidewaveUrls("https://dev.example.com/preview/tidewave/mcp?browser=false"), {
    mcpUrl: "https://dev.example.com/preview/tidewave/mcp?browser=false",
    connectUrl: "https://dev.example.com/preview/tidewave",
  });
  assert.equal(tidewaveUrls("file:///tidewave/mcp"), undefined);
  assert.equal(tidewaveUrls("http://localhost/not-a-tidewave-endpoint"), undefined);
});

test("only returns the automatic browser URL when Connect answers with a successful GET", async (t) => {
  let request;
  let status = 200;
  const server = createServer((incoming, response) => {
    request = { method: incoming.method, path: incoming.url };
    response.writeHead(status);
    response.end();
  });
  t.after(() => server.close());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  const connectUrl = `http://127.0.0.1:${server.address().port}/preview/tidewave`;
  assert.equal(await reachableConnectPage(connectUrl), `${connectUrl}/connect`);
  assert.deepEqual(request, { method: "GET", path: "/preview/tidewave/connect" });

  status = 404;
  assert.equal(await reachableConnectPage(connectUrl), undefined);

  await new Promise((resolve) => server.close(resolve));
  assert.equal(await reachableConnectPage(connectUrl), undefined);
});
