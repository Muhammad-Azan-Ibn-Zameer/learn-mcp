//* This file is used to create a fresh MCP server for each incoming request to the Cloudflare Worker (workers runtime).

import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

//* Input and output schemas for the "MCP SERVER" tools.

// for greet tool
const greetInputSchema = z.object({
	name: z
		.string()
		.trim()
		.min(1, "Name must not be empty.")
		.max(100, "Name must be 100 characters or fewer.")
		.describe("The person's name to include in the greeting."),
});

const greetOutputSchema = z.object({
	greeting: z.string(),
	name: z.string(),
});

// for get_time tool
const getTimeInputSchema = z.object({
	timezone: z
		.string()
		.trim()
		.min(1, "Timezone must not be empty when provided.")
		.max(64, "Timezone identifier is too long.")
		.optional()
		.describe(
			"Optional IANA timezone identifier (for example 'UTC', 'Asia/Karachi', or 'America/New_York'). Defaults to 'UTC' when omitted.",
		),
});

const getTimeOutputSchema = z.object({
	timezone: z.string(),
	isoUtc: z.string(),
	formatted: z.string(),
});

/**
 * When CreateServer get called its calls the McpServer class constructor to create
 *  a fresh McpServer object per request so no request or client state
 * leaks across concurrent requests handled by the same isolate.
 **/

export function createServer(): McpServer {
	const server = new McpServer({
		name: "learn-mcp-step-01",
		version: "0.1.0",
	});

	//? registerTool() method is used to register the tools inside the MCP server. It takes 3 parameters
	//* 1. toolName : name of the tool
	//* 2. toolMetadata : metadata of the tool (title, description, inputSchema, outputSchema, annotations) etc
	//* 3. toolHandler : handler function that will be called when the tool is invoked

	// Register the "greet" tool inside the MCP server.
	server.registerTool(
		"greet",
		{
			title: "Greet User",
			description:
				"Return a friendly greeting for a person by name. Use this when the user asks to greet or welcome someone; do not use it for date or time questions (use get_time for those).",
			inputSchema: greetInputSchema,
			outputSchema: greetOutputSchema,
			annotations: {
				title: "Greet User",
				readOnlyHint: true,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: false,
			},
		},
		async ({ name }) => {
			const greeting = `Hello, ${name}! Welcome aboard.`;
			return {
				content: [{ type: "text", text: greeting }],
				structuredContent: { greeting, name },
			};
		},
	);

	// Register the "get_time" tool inside the MCP server.
	server.registerTool(
		"get_time",
		{
			title: "Get Current Time",
			description:
				"Return the current date and time, optionally formatted for a specific IANA timezone (such as 'UTC', 'Asia/Karachi', or 'America/New_York'). Use this for time or timezone questions; do not use greet for those.",
			inputSchema: getTimeInputSchema,
			outputSchema: getTimeOutputSchema,
			annotations: {
				title: "Get Current Time",
				readOnlyHint: true,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: false,
			},
		},
		async ({ timezone }) => {
			const requestedTimezone = timezone ?? "UTC";
			const now = new Date();

			let formatter: Intl.DateTimeFormat;
			try {
				formatter = new Intl.DateTimeFormat("en-US", {
					timeZone: requestedTimezone,
					dateStyle: "full",
					timeStyle: "long",
				});
			} catch {
				return {
					isError: true,
					content: [
						{
							type: "text",
							text: `Unknown IANA timezone "${requestedTimezone}". Pass a valid IANA identifier such as "UTC", "Asia/Karachi", "Europe/London", or "America/New_York".`,
						},
					],
				};
			}

			const resolvedTimezone = formatter.resolvedOptions().timeZone;
			const formatted = formatter.format(now);
			const isoUtc = now.toISOString();
			const summary = `Current time in ${resolvedTimezone}: ${formatted} (${isoUtc}).`;

			return {
				content: [{ type: "text", text: summary }],
				structuredContent: {
					timezone: resolvedTimezone,
					isoUtc,
					formatted,
				},
			};
		},
	);

	//* returning the fresh MCP server object , which will be used by the mcpHandler to handle the incoming requests.
	return server;
}

// createServer() → server (greet + get_time)     stays in the Worker
//                     ├── tools/list        →    descriptions of both tools → client
//                     └── tools/call greet  →    only greet's result        → client
