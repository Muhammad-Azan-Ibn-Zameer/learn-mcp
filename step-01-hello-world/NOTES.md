# Step 01 Notes: Hello Remote MCP Server

**Live MCP URL:** `https://learn-mcp-step-01.azan96593.workers.dev/mcp`

Worker: `learn-mcp-step-01` (stateless Streamable HTTP MCP server at `/mcp`, exposing `greet` and `get_time` via `createMcpHandler` in [src/index.ts](./src/index.ts) and a per-request `McpServer` factory in [src/server.ts](./src/server.ts)).

## Run locally

Run all commands from inside `step-01-hello-world/`:

```bash
npm install
npm run dev
```

- `npm run dev` runs `npx cf dev` (Vite + local `workerd` runtime) and serves MCP at `http://localhost:5173/mcp` (`http://127.0.0.1:5173/mcp`).
- Visiting `/` returns `404 Not Found` and a browser `GET /mcp` returns `405 Method not allowed.`; `/mcp` expects MCP `POST` JSON-RPC requests.
- To test interactively in another terminal:
  ```bash
  npx @modelcontextprotocol/inspector
  ```
  Choose **Streamable HTTP** and connect to `http://localhost:5173/mcp`.

## Test and check

```bash
npm test                                  # Runs Vitest inside workerd (@cloudflare/vitest-plugin)
npm run typecheck                         # Generates .cloudflare/types and runs tsc --noEmit
npx vp fmt --check src test               # Checks code formatting without touching README.md
npx vp lint src test                      # Lints src/ and test/ with type-aware rules
```

Quick `curl` check against the deployed endpoint:

```bash
curl -X POST https://learn-mcp-step-01.azan96593.workers.dev/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "MCP-Protocol-Version: 2025-11-25" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

## Deploy

`cf` is installed locally as a devDependency, so invoke it via `npx cf ...` or the `npm run` scripts:

```bash
npx cf auth whoami                        # Verify Cloudflare login (run `npx cf auth login` if needed)
npm run build                             # Bundle the Worker with Vite (`cf build`)
npx cf deploy --prebuilt --dry-run        # Optional upload-size and config check
npm run deploy                            # Deploy (`cf deploy`) to workers.dev
```

## Reflection

- **What I learned:** I learned what Cloudflare and its Workers are, how the full request flow works from the Cloudflare server to the Worker to the MCP server, why we create a fresh `McpServer` per request instead of at module level, what a transport is, and more.
- **What was hard and how I got past it:** The harder part was understanding how the code works together, how all the pieces flow, and what the Workers runtime is versus the Worker itself.
- **What I will learn next on my own:** I don't know yet, but I'll keep exploring.
