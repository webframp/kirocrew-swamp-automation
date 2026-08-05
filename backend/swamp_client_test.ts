/**
 * Tests for SwampQueryClient — the WebSocket client that speaks the
 * swamp serve protocol.
 */

import { assertEquals, assertRejects } from "@std/assert";
import { SwampQueryClient } from "./swamp_client.ts";

// ── Mock WebSocket server ────────────────────────────────────────────────────

interface MockServer {
  port: number;
  close: () => void;
  lastMessage: () => string | null;
}

function createMockServe(
  handler: (msg: Record<string, unknown>) => Record<string, unknown> | null,
): Promise<MockServer> {
  let lastMsg: string | null = null;

  const server = Deno.serve({ port: 0, hostname: "127.0.0.1" }, (req) => {
    if (req.headers.get("upgrade") === "websocket") {
      const { socket, response } = Deno.upgradeWebSocket(req);
      socket.onmessage = (event) => {
        lastMsg = event.data as string;
        const parsed = JSON.parse(lastMsg);
        const reply = handler(parsed);
        if (reply) {
          socket.send(JSON.stringify(reply));
        }
      };
      return response;
    }
    return new Response("not a websocket", { status: 400 });
  });

  const addr = server.addr as Deno.NetAddr;
  return Promise.resolve({
    port: addr.port,
    close: () => server.shutdown(),
    lastMessage: () => lastMsg,
  });
}

// ── Tests ────────────────────────────────────────────────────────────────────

Deno.test("SwampQueryClient connects and sends model.search", async () => {
  const mock = await createMockServe((msg) => ({
    type: "model.search",
    id: msg.id as string,
    payload: { data: { results: [{ name: "test-model", type: "@test/type" }] } },
  }));

  try {
    const client = new SwampQueryClient({ url: `ws://127.0.0.1:${mock.port}` });
    const result = await client.modelSearch();
    assertEquals((result as { results: unknown[] }).results.length, 1);
    assertEquals((result as { results: Array<{ name: string }> }).results[0].name, "test-model");
    client.close();
  } finally {
    mock.close();
  }
});

Deno.test("SwampQueryClient handles error response", async () => {
  const mock = await createMockServe((msg) => ({
    type: "error",
    id: msg.id as string,
    error: { code: "access_denied", message: "not authorized" },
  }));

  try {
    const client = new SwampQueryClient({ url: `ws://127.0.0.1:${mock.port}` });
    await assertRejects(
      () => client.modelSearch(),
      Error,
      "access_denied",
    );
    client.close();
  } finally {
    mock.close();
  }
});

Deno.test("SwampQueryClient appends token to URL", async () => {
  let receivedUrl = "";
  const server = Deno.serve({ port: 0, hostname: "127.0.0.1" }, (req) => {
    receivedUrl = req.url;
    if (req.headers.get("upgrade") === "websocket") {
      const { socket, response } = Deno.upgradeWebSocket(req);
      socket.onmessage = (event) => {
        const msg = JSON.parse(event.data as string);
        socket.send(JSON.stringify({
          type: msg.type, id: msg.id,
          payload: { data: { results: [] } },
        }));
      };
      return response;
    }
    return new Response("", { status: 400 });
  });

  const addr = server.addr as Deno.NetAddr;
  try {
    const client = new SwampQueryClient({
      url: `ws://127.0.0.1:${addr.port}`,
      token: "myname.mysecret",
    });
    await client.modelSearch();
    assertEquals(receivedUrl.includes("token=myname.mysecret"), true);
    client.close();
  } finally {
    server.shutdown();
  }
});

Deno.test("SwampQueryClient times out on connect failure", async () => {
  // Connect to a port nothing listens on
  const client = new SwampQueryClient({
    url: "ws://127.0.0.1:19999",
    connectTimeoutMs: 500,
  });
  await assertRejects(
    () => client.request("model.search"),
    Error,
  );
});

Deno.test("SwampQueryClient request timeout", async () => {
  // Server accepts but never responds
  const server = Deno.serve({ port: 0, hostname: "127.0.0.1" }, (req) => {
    if (req.headers.get("upgrade") === "websocket") {
      const { response } = Deno.upgradeWebSocket(req);
      // Don't send any reply
      return response;
    }
    return new Response("", { status: 400 });
  });

  const addr = server.addr as Deno.NetAddr;
  try {
    const client = new SwampQueryClient({
      url: `ws://127.0.0.1:${addr.port}`,
      requestTimeoutMs: 500,
    });
    await assertRejects(
      () => client.modelSearch(),
      Error,
      "timeout",
    );
    client.close();
  } finally {
    server.shutdown();
  }
});

Deno.test("SwampQueryClient workflowSearch sends correct type", async () => {
  let receivedType = "";
  const mock = await createMockServe((msg) => {
    receivedType = msg.type as string;
    return { type: msg.type, id: msg.id as string, payload: { data: { results: [] } } };
  });

  try {
    const client = new SwampQueryClient({ url: `ws://127.0.0.1:${mock.port}` });
    await client.workflowSearch();
    assertEquals(receivedType, "workflow.search");
    client.close();
  } finally {
    mock.close();
  }
});

Deno.test("SwampQueryClient dataSearch passes payload", async () => {
  let receivedPayload: Record<string, unknown> = {};
  const mock = await createMockServe((msg) => {
    receivedPayload = (msg.payload ?? {}) as Record<string, unknown>;
    return { type: msg.type, id: msg.id as string, payload: { data: { results: [] } } };
  });

  try {
    const client = new SwampQueryClient({ url: `ws://127.0.0.1:${mock.port}` });
    await client.dataSearch("test-query", "my-model", 5);
    assertEquals(receivedPayload.query, "test-query");
    assertEquals(receivedPayload.model, "my-model");
    assertEquals(receivedPayload.limit, 5);
    client.close();
  } finally {
    mock.close();
  }
});
