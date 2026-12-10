# Tidewave for Paseo

This community plugin adds Tidewave Inspector attachments, project-scoped Tidewave MCP registration for Codex, and a Command Center action that opens Tidewave Connect.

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

From a daemon with Git read access to this private repository:

```sh
paseo plugin add git:jechol/paseo-tidewave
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

## Use the Inspector and Vision mode

- Copy a prompt from the Tidewave Toolbar Inspector and paste it into the Paseo composer. Edit the request as usual. The eye icon opens the attachment preview before sending.
- Open the workspace's Command Center and search for **Tidewave Connect**. In the browser page that opens, enable **Vision mode** and share the application tab. For remote worktrees, use a development address reachable from the browser.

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
