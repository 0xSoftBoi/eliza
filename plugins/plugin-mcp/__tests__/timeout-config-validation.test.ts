import { describe, expect, it, vi } from "vitest";
import { McpService } from "../src/service";
import { DEFAULT_MCP_TIMEOUT_MS, MAX_MCP_TIMEOUT_MS, isMcpSettings } from "../src/types";

function stdio(timeoutInMillis: unknown) {
  return { servers: { test: { type: "stdio", command: "node", timeoutInMillis } } };
}

function http(timeout: unknown) {
  return { servers: { test: { type: "streamable-http", url: "https://mcp.example.com", timeout } } };
}

describe("MCP timeout config validation", () => {
  it.each([1, 250, 60_000])("accepts positive finite stdio timeout %s", (value) => {
    expect(isMcpSettings(stdio(value))).toBe(true);
  });
  it.each([1, 250, 60_000])("accepts positive finite HTTP timeout %s", (value) => {
    expect(isMcpSettings(http(value))).toBe(true);
  });
  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, MAX_MCP_TIMEOUT_MS + 1, Number.MAX_VALUE])(
    "rejects invalid stdio timeout %s",
    (value) => expect(isMcpSettings(stdio(value))).toBe(false),
  );
  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, MAX_MCP_TIMEOUT_MS + 1, Number.MAX_VALUE])(
    "rejects invalid HTTP timeout %s",
    (value) => expect(isMcpSettings(http(value))).toBe(false),
  );
  it("permits omitted timeout fields", () => {
    expect(isMcpSettings({ servers: { stdio: { type: "stdio", command: "node" } } })).toBe(true);
    expect(isMcpSettings({ servers: { remote: { type: "streamable-http", url: "https://mcp.example.com" } } })).toBe(true);
  });
});

describe("MCP request timeout wiring", () => {
  async function callWithConfig(config: Record<string, unknown>) {
    const service = new McpService();
    const callTool = vi.fn(async () => ({ content: [] }));
    const internals = service as unknown as {
      connections: Map<string, { server: { disabled?: boolean; config: string }; client: { callTool: typeof callTool } }>;
    };
    internals.connections.set("test", {
      server: { disabled: false, config: JSON.stringify(config) },
      client: { callTool },
    });
    await service.callTool("test", "tool");
    return callTool;
  }

  it("uses the configured HTTP timeout instead of silently ignoring it", async () => {
    const callTool = await callWithConfig({ type: "streamable-http", url: "https://mcp.example.com", timeout: 1234 });
    expect(callTool).toHaveBeenCalledWith(
      { name: "tool", arguments: undefined },
      undefined,
      { timeout: 1234 },
    );
  });

  it("preserves the configured stdio timeout", async () => {
    const callTool = await callWithConfig({ type: "stdio", command: "node", timeoutInMillis: 2345 });
    expect(callTool).toHaveBeenCalledWith(
      { name: "tool", arguments: undefined },
      undefined,
      { timeout: 2345 },
    );
  });

  it("uses the documented default when no timeout is configured", async () => {
    const callTool = await callWithConfig({ type: "http", url: "https://mcp.example.com" });
    expect(callTool).toHaveBeenCalledWith(
      { name: "tool", arguments: undefined },
      undefined,
      { timeout: DEFAULT_MCP_TIMEOUT_MS },
    );
  });
});
