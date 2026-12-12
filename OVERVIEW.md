# Tidewave for Paseo

A community plugin for using Tidewave with Paseo. It turns Inspector prompts into element attachments, connects Codex to the development project's Tidewave MCP server, and opens Tidewave Connect from the workspace.

## Inspect an element

Use the Inspector in the Tidewave Toolbar and copy its prompt. Paste it into the Paseo composer. The selected element appears as an attachment and the request stays editable. The eye icon opens a preview of the page URL, CSS selector, and framework rendering trace.

When you send the message, Paseo passes the edited request and the inspection context to Codex. The plugin also renders previously sent Inspector prompts as expandable cards.

## Connect the project

Configure a Tidewave MCP server in Codex or declare it as `mcpServers.tidewave` in the project's `.mcp.json`. A Codex entry with that name takes precedence. When Paseo opens a Codex session, the plugin resolves the project endpoint and adds it to the session. Start the development server before opening the session so Codex can discover its tools. If the server starts later, use **Reload agent** if the tools are missing.

A fixed URL works across projects. URLs and headers can also use `${VARIABLE}` placeholders from the worktree's approved direnv environment or the existing launch environment. The plugin reads the variables referenced by the declaration.

## Open Tidewave Connect

On Paseo desktop, each agent gets its own Connect tab once the project's Connect page responds. Selecting an agent shows its tab, and closing that tab stops it from opening again automatically. While the Connect page is reachable, **Tidewave** appears above the message input only if the agent has no open Connect tab. Configure **Open Connect automatically** and **Show Tidewave button** independently in the plugin's **Tidewave Connect** settings.

In Connect, select **New session**, open the page you want the agent to use, and copy the session's connection prompt into that agent's chat. The prompt includes its page URL and session ID for `browser_eval`.

To open Connect in the system browser, use the **Tidewave Connect** command in the workspace's Command Center. For Vision mode, use a supported Chromium browser, enable **Vision mode**, and approve tab sharing. For a remote worktree, use a Tidewave address that the browser can reach.

See the [README](https://github.com/jechol/paseo-tidewave#configure-the-mcp-endpoint) for a configuration example.
