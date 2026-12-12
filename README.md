# Tidewave for Paseo

This community plugin adds Tidewave Inspector attachments, project-scoped Tidewave MCP registration for Codex, and an optional Tidewave Connect tab beside each agent.

## Requirements

- Paseo 0.20.2 or later
- Codex for automatic MCP registration
- A project with a Tidewave development endpoint
- A Chromium browser for Tidewave Vision mode

## Install

From a local checkout:

```sh
paseo plugin add "$PWD"
```

Install version 0.1.0 directly from GitHub:

```sh
paseo plugin add git:jechol/paseo-tidewave --ref v0.1.0
```

Approve the plugin in the Paseo client if prompted. New installations use `paseo-tidewave` as the default installation ID.

## Configure the MCP endpoint

If Codex already has an enabled MCP server named `tidewave`, the plugin uses that configuration. Otherwise, add a Tidewave endpoint to the project's `.mcp.json`:

```json
{
  "mcpServers": {
    "tidewave": {
      "type": "http",
      "url": "http://localhost:4000/tidewave/mcp"
    }
  }
}
```

Use the URL for the development server on the host running the Paseo agent. If worktrees use different ports, an address such as `http://localhost:${PORT}/tidewave/mcp` can use either a value from an approved direnv configuration or one already in the agent's environment. Unknown addresses are left unconfigured.

Start the development server before opening the Codex session. If the server starts after Codex tries to discover its tools, reload the agent when needed.

## Use the Inspector

Copy a prompt from the Tidewave Toolbar Inspector and paste it into the Paseo composer. Edit the request as usual. The eye icon opens the attachment preview before sending.

## Open Connect beside an agent

In the Paseo desktop app, each agent gets its own Connect tab in the right-hand browser pane once the configured Connect page responds successfully. Select another agent to show its Connect tab. If you close an automatically opened tab, switching agents will not reopen it.

Under **Tidewave Connect** in Paseo's plugin settings, both options are on by default and can be changed independently:

- **Open Connect automatically** opens and switches Connect tabs as you select agents.
- **Show Tidewave button** lets you open or reopen Connect from above the message input. The button appears when the Connect page responds and the current agent has no open Connect tab.

1. In the agent's Connect tab, select **New session**.
2. Open the page that you want the agent to use and copy the connection prompt from that session.
3. Paste the prompt into that agent's chat and send it. Tidewave includes the page URL and `sid` in the prompt. The agent can reuse that `sid` for later `browser_eval` calls.

Both preferences are saved on the device. The workspace's **Tidewave Connect** Command Center action opens Connect in the system browser regardless of these settings. To use Vision mode there, enable **Vision mode** in a supported Chromium browser and approve tab sharing. For remote worktrees, use a Tidewave address that the browser can reach.

## Develop

```sh
npm ci
npm run typecheck
npm test
```

Reload the installed plugin after editing it. Use its current installation ID if you installed it with an explicit override.

```sh
paseo plugin reload paseo-tidewave
```

## References

- [Paseo plugin quickstart](https://paseo.sh/docs/plugins)
- [Paseo MCP injection hook](https://paseo.sh/docs/plugins/hooks#inject-mcp-servers)
- [Tidewave Vision mode](https://tidewave.hexdocs.pm/vision_mode.html)
