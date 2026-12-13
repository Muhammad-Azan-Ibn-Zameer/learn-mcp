import {
	CLIENT_CAPABILITIES_META_KEY,
	PROTOCOL_VERSION_META_KEY,
	SERVER_INFO_META_KEY,
} from "@modelcontextprotocol/server";
import { exports } from "cloudflare:workers";
import { expect, it } from "vite-plus/test";

const PROTOCOL_VERSION = "2026-07-28";

type JsonRpcSuccess<T> = {
	jsonrpc: "2.0";
	id: number;
	result: T;
};

type ToolCallResult<T = Record<string, unknown>> = {
	isError?: boolean;
	content: Array<{ type: string; text?: string }>;
	structuredContent?: T;
};

async function callMcp<T>(
	method: string,
	params: Record<string, unknown> = {},
	mcpName?: string,
): Promise<{ status: number; body: JsonRpcSuccess<T> }> {
	const headers: Record<string, string> = {
		"content-type": "application/json",
		accept: "application/json, text/event-stream",
		"mcp-protocol-version": PROTOCOL_VERSION,
		"mcp-method": method,
	};
	if (mcpName !== undefined) {
		headers["mcp-name"] = mcpName;
	}

	const response = await exports.default.fetch("https://example.com/mcp", {
		method: "POST",
		headers,
		body: JSON.stringify({
			jsonrpc: "2.0",
			id: 1,
			method,
			params: {
				...params,
				_meta: {
					[PROTOCOL_VERSION_META_KEY]: PROTOCOL_VERSION,
					[CLIENT_CAPABILITIES_META_KEY]: {},
				},
			},
		}),
	});

	return {
		status: response.status,
		body: (await response.json()) as JsonRpcSuccess<T>,
	};
}

it("returns 404 outside /mcp", async () => {
	const response = await exports.default.fetch("https://example.com/");
	expect(response.status).toBe(404);
});

it("responds to server/discover on /mcp", async () => {
	const { status, body } = await callMcp<{
		supportedVersions: string[];
		capabilities: { tools?: Record<string, unknown> };
		_meta?: Record<string, unknown>;
	}>("server/discover");

	expect(status).toBe(200);
	expect(body.result.supportedVersions).toContain(PROTOCOL_VERSION);
	expect(body.result.capabilities.tools).toBeDefined();
	expect(body.result._meta?.[SERVER_INFO_META_KEY]).toEqual({
		name: "learn-mcp-step-01",
		version: "0.1.0",
	});
});

it("lists greet and get_time with schemas and annotations", async () => {
	const { status, body } = await callMcp<{
		tools: Array<{
			name: string;
			title?: string;
			description?: string;
			inputSchema: { required?: string[] };
			annotations?: Record<string, unknown>;
		}>;
	}>("tools/list");

	expect(status).toBe(200);
	const names = body.result.tools.map((tool) => tool.name);
	expect(names).toEqual(["greet", "get_time"]);

	const greet = body.result.tools[0];
	expect(greet.inputSchema.required).toEqual(["name"]);
	expect(greet.annotations).toMatchObject({
		title: "Greet User",
		readOnlyHint: true,
		destructiveHint: false,
	});

	const getTime = body.result.tools[1];
	expect(getTime.inputSchema.required ?? []).toEqual([]);
	expect(getTime.annotations).toMatchObject({
		title: "Get Current Time",
		readOnlyHint: true,
		destructiveHint: false,
	});
});

it("calls greet and validates required non-empty name", async () => {
	const valid = await callMcp<ToolCallResult<{ greeting: string; name: string }>>(
		"tools/call",
		{ name: "greet", arguments: { name: "Azan" } },
		"greet",
	);

	expect(valid.status).toBe(200);
	expect(valid.body.result.isError).toBeUndefined();
	expect(valid.body.result.content[0]?.text).toBe("Hello, Azan! Welcome aboard.");
	expect(valid.body.result.structuredContent).toEqual({
		greeting: "Hello, Azan! Welcome aboard.",
		name: "Azan",
	});

	const blank = await callMcp<ToolCallResult>(
		"tools/call",
		{ name: "greet", arguments: { name: "   " } },
		"greet",
	);

	expect(blank.status).toBe(200);
	expect(blank.body.result.isError).toBe(true);
});

it("calls get_time with default UTC, explicit IANA timezone, and invalid timezone", async () => {
	const utcResult = await callMcp<
		ToolCallResult<{ timezone: string; isoUtc: string; formatted: string }>
	>("tools/call", { name: "get_time", arguments: {} }, "get_time");

	expect(utcResult.status).toBe(200);
	expect(utcResult.body.result.isError).toBeUndefined();
	expect(utcResult.body.result.structuredContent?.timezone).toBe("UTC");
	expect(utcResult.body.result.content[0]?.text).toContain("UTC");

	const karachiResult = await callMcp<
		ToolCallResult<{ timezone: string; isoUtc: string; formatted: string }>
	>("tools/call", { name: "get_time", arguments: { timezone: "Asia/Karachi" } }, "get_time");

	expect(karachiResult.status).toBe(200);
	expect(karachiResult.body.result.isError).toBeUndefined();
	expect(karachiResult.body.result.structuredContent?.timezone).toBe("Asia/Karachi");

	const invalidResult = await callMcp<ToolCallResult>(
		"tools/call",
		{ name: "get_time", arguments: { timezone: "Mars/Olympus" } },
		"get_time",
	);

	expect(invalidResult.status).toBe(200);
	expect(invalidResult.body.result.isError).toBe(true);
	expect(invalidResult.body.result.content[0]?.text).toContain("Unknown IANA timezone");
});

it("handles 20 concurrent greet calls without mixing responses", async () => {
	const names = Array.from({ length: 20 }, (_, index) => `Guest-${index + 1}`);

	const results = await Promise.all(
		names.map((name) =>
			callMcp<ToolCallResult<{ greeting: string; name: string }>>(
				"tools/call",
				{ name: "greet", arguments: { name } },
				"greet",
			).then((response) => ({ name, response })),
		),
	);

	expect(results).toHaveLength(20);
	for (const { name, response } of results) {
		const expectedGreeting = `Hello, ${name}! Welcome aboard.`;

		expect(response.status).toBe(200);
		expect(response.body.result.isError).toBeUndefined();
		expect(response.body.result.content[0]?.text).toBe(expectedGreeting);
		expect(response.body.result.structuredContent).toEqual({
			greeting: expectedGreeting,
			name,
		});
	}
});
