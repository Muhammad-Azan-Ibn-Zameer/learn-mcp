//* Main entry point of the Worker. The default export is an object whose fetch()
//* method handles incoming requests. `satisfies ExportedHandler<Env>` is a
//* type check only and does nothing at runtime.

import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server.ts";

// module scope : runs once
// "createMcpHandler" Creates a mcpHanlder once at module scope; holds no per-request state.
const mcpHandler = createMcpHandler(createServer, { route: "/mcp" });
//    │                             │             └── options
//    │                             └── how to build an MCP server
//    └── the handler you get back

export default {
	fetch(request, env, ctx) {
		return mcpHandler(request, env, ctx);
	},
} satisfies ExportedHandler<Env>;

// ```
// Worker loads → mcpHandler created (once)
//    /mcp request 1 -> mcpHandler() → createServer() → server A
//    /mcp request 2-> mcpHandler() → createServer() → server B
//    /mcp request 3 -> mcpHandler() → createServer() → server C
// ```
