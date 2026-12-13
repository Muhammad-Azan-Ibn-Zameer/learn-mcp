//* This file is used to configure a cloudflare worker

import { defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({  //* defining worker configurations
	worker: {
		name: "learn-mcp-step-01", //* worker name
		compatibilityDate: "2026-12-12", //* Uses Workers runtime behaviour as of this date
		entrypoint,  //* The Worker's main module (file). For each incoming request, the Workers
           			 //* runtime calls the fetch() method of its default export. (i.e entrypoint.default.fetch(request, env, ctx) )
	},
});




//! Important

//? How a request reaches the Worker we created
//
// MCP client sends a request (when ever any client send request to the MCP server it uses the MCP client )

//(1   → Cloudflare server               // your own computer during development
//(2   → Workers runtime (workerd)       // runs our Worker's code; receives the request and calls (if getting confused by worker runtime, simply you can say that worker code is running on the 
// 																								cloudflare server or on your computer during development)
//(3  → default.fetch(request, env, ctx) // this function then calls
//(4  → mcpHandler(request, env, ctx)   // only handles the /mcp path from the address and calls the
//(5   → createServer()                  // it creates a fresh MCP server, registers the tools and returns the MCP server object to the mcpHandler function
//(6   → mcpHandler                       // connects the server to a transport, it  gives the client's message to the server 
//(7   → MCP server reads the message
//       • tools/list → returns the available tools
//       • tools/call → runs the requested tool and tool return response
//(8   → transport takes the server's reply and puts it into an HTTP response
//(9   → mcpHandler returns the result as an HTTP Response to fetch() (the worker function)
//(10   → Response goes back to the client


//? what is a transport ?
// MCP server can not understand the http request directly, it needs a transport to convert the http request into a format that the MCP server can understand.
// The transport is responsible for taking the MCP message out of the HTTP request and giving it to the server, then putting the server's reply into an HTTP response.

//* Transport: takes the MCP message out of the HTTP request and gives it to the
//* server, then puts the server's reply into an HTTP response.

//? One more important thing just for knowledge :

//* https://learn-mcp-step-01.your-name.workers.dev/mcp this is the url where our MCP SERVER is running

// https://learn-mcp-step-01.your-name.workers.dev      /mcp  ->		( /mcp is the path parameter on that url/address which checked by the mcpHandler function  )
// └──this path gets the request to your Worker ─────┘   └── checked by your code


//* Every path on that address reaches your fetch(). Then mcpHandler looks at the path:

//  /mcp    → fetch() → mcpHandler → matches     → MCP server handles it
//  /hello  → fetch() → mcpHandler → no match    → 404 Not Found
//  /       → fetch() → mcpHandler → no match    → 404 Not Found



//*? running cloudlfare worker locally on our computer

//* npm run dev -> runs the cloudflare development server locally on our computer in which worker code is running (basically worke runtime is running the worker code)
// cf dev
//   └── Vite dev server    // gives the localhost URL, reloads when you edit
//         └── workerd      // the Workers runtime, on your computer
//               └── your Worker: fetch() → mcpHandler() → createServer()



//? when testing MCP server locally we use the MCP inspector 




