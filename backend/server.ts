/**
 * Swamp Automation — KiroCrew app backend.
 *
 * A thin Deno HTTP server that talks to swamp serve via WebSocket (using the
 * @swamp-club/swamp-lib protocol) and exposes REST endpoints the dashboard
 * UI fetches from.
 *
 * Env vars:
 *   SWAMP_SERVE_URL  — ws:// URL to the swamp serve instance
 *   SWAMP_SERVER_TOKEN — token in name.secret format for auth
 *   PORT — HTTP port to listen on (default: auto-assigned)
 */

import { SwampQueryClient } from "./swamp_client.ts";

// ── Config ───────────────────────────────────────────────────────────────────

const SERVE_URL = Deno.env.get("SWAMP_SERVE_URL") ?? "ws://127.0.0.1:9090";
const SERVER_TOKEN = Deno.env.get("SWAMP_SERVER_TOKEN") ?? "";
const PORT = parseInt(Deno.env.get("PORT") ?? "0", 10);

// Resolve token: if not in env, try reading from stored credentials
async function resolveToken(): Promise<string> {
  if (SERVER_TOKEN) return SERVER_TOKEN;

  // Try reading from swamp's credential store
  const home = Deno.env.get("HOME") ?? "/home/exedev";
  const credPath = `${home}/.config/swamp/servers.json`;
  try {
    const raw = await Deno.readTextFile(credPath);
    const creds = JSON.parse(raw);
    // Credentials are keyed by http URL
    const httpUrl = SERVE_URL.replace("ws://", "http://").replace("wss://", "https://");
    const entry = creds[httpUrl] ?? creds[httpUrl.replace(/\/$/, "")];
    if (entry?.token) return entry.token;
  } catch {
    // No credential file or unreadable — proceed without token
  }
  return "";
}

// ── Client ───────────────────────────────────────────────────────────────────

let client: SwampQueryClient | null = null;

async function getClient(): Promise<SwampQueryClient> {
  if (client?.connected) return client;

  const token = await resolveToken();
  client = new SwampQueryClient({
    url: SERVE_URL,
    token: token || undefined,
  });
  await client.connect();
  return client;
}

// ── Routes ───────────────────────────────────────────────────────────────────

async function handleStatus(): Promise<Response> {
  const c = await getClient();
  const [models, workflows, data, runs, extensions] = await Promise.allSettled([
    c.modelSearch(),
    c.workflowSearch(),
    c.dataSearch(undefined, undefined, 20),
    c.workflowRunSearch(),
    c.extensionList(),
  ]);

  const extract = (r: PromiseSettledResult<Record<string, unknown>>) =>
    r.status === "fulfilled" ? r.value : null;

  const modelsData = extract(models);
  const workflowsData = extract(workflows);
  const dataData = extract(data);
  const runsData = extract(runs);
  const extensionsData = extract(extensions);

  // Normalize into the shape the dashboard UI expects
  const modelsList = Array.isArray(modelsData?.results)
    ? (modelsData.results as Record<string, unknown>[]).map((m) => ({
        name: m.name,
        type: m.type,
        status: m.status ?? "idle",
        lastRun: m.lastRunAt ?? null,
      }))
    : [];

  const workflowsList = Array.isArray(workflowsData?.results)
    ? (workflowsData.results as Record<string, unknown>[]).map((w) => ({
        name: w.name,
        jobs: w.jobCount ?? null,
        lastStatus: w.lastStatus ?? null,
        lastRun: w.lastRunAt ?? null,
      }))
    : [];

  const dataList = Array.isArray(dataData?.results)
    ? (dataData.results as Record<string, unknown>[]).map((d) => ({
        name: d.name,
        model: d.modelName,
        type: d.type,
        versions: d.version ?? null,
        createdAt: d.createdAt ?? null,
      }))
    : [];

  const runsList = Array.isArray(runsData?.results)
    ? (runsData.results as Record<string, unknown>[]).map((r) => ({
        label: r.workflowName ?? r.name ?? "unknown",
        status: r.status ?? "unknown",
        duration: r.duration ?? null,
        timestamp: r.startedAt ?? r.createdAt ?? null,
      }))
    : [];

  const extensionsList = Array.isArray(extensionsData?.extensions)
    ? (extensionsData.extensions as Record<string, unknown>[]).map((e) => ({
        name: e.name ?? e.package,
        version: e.version ?? null,
      }))
    : Array.isArray(extensionsData?.results)
    ? (extensionsData.results as Record<string, unknown>[]).map((e) => ({
        name: e.name ?? e.package,
        version: e.version ?? null,
      }))
    : [];

  // Serve status — if we got model data back, serve is reachable
  const serveReachable = modelsList.length > 0 || models.status === "fulfilled";
  const serve = {
    running: serveReachable,
    port: serveReachable
      ? parseInt(new URL(SERVE_URL.replace("ws", "http")).port || "9090", 10)
      : undefined,
  };

  return json({
    models: modelsList,
    workflows: workflowsList,
    data: dataList,
    runs: runsList,
    extensions: extensionsList,
    serve,
  });
}

async function handleModels(): Promise<Response> {
  const c = await getClient();
  const result = await c.modelSearch();
  return json(result);
}

async function handleWorkflows(): Promise<Response> {
  const c = await getClient();
  const result = await c.workflowSearch();
  return json(result);
}

async function handleData(url: URL): Promise<Response> {
  const c = await getClient();
  const model = url.searchParams.get("model") ?? undefined;
  const limit = parseInt(url.searchParams.get("limit") ?? "20", 10);
  const result = await c.dataSearch(undefined, model, limit);
  return json(result);
}

async function handleRuns(): Promise<Response> {
  const c = await getClient();
  const result = await c.workflowRunSearch();
  return json(result);
}

async function handleExtensions(): Promise<Response> {
  const c = await getClient();
  const result = await c.extensionList();
  return json(result);
}

async function handleModelDescribe(url: URL): Promise<Response> {
  const model = url.searchParams.get("model");
  if (!model) return json({ error: "model param required" }, 400);
  const c = await getClient();
  const result = await c.modelGet(model);
  return json(result);
}

async function handleModelRun(req: Request): Promise<Response> {
  if (req.method !== "POST") return json({ error: "POST required" }, 405);
  const body = await req.json();
  const { model, method, input } = body;
  if (!model || !method) return json({ error: "model and method required" }, 400);
  const c = await getClient();
  // model.method.run is a streaming operation — we use a simpler request
  // that waits for the done/error frame
  const payload: Record<string, unknown> = { modelOrType: model, method };
  if (input) payload.input = input;
  const result = await c.request("model.method.run", payload);
  return json(result);
}

function handleHealth(): Response {
  return json({ ok: true, serveUrl: SERVE_URL, connected: client?.connected ?? false });
}

// ── Server ───────────────────────────────────────────────────────────────────

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function notFound(): Response {
  return json({ error: "not found" }, 404);
}

function errorResponse(err: unknown): Response {
  const message = err instanceof Error ? err.message : String(err);
  console.error("[swamp-backend]", message);
  return json({ error: message }, 502);
}

async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname;

  // Strip the app proxy prefix if present
  const route = path.replace(/^\/api\/apps\/swamp-automation/, "").replace(/^\/api/, "") || "/";

  try {
    switch (route) {
      case "/health":
        return handleHealth();
      case "/status":
        return await handleStatus();
      case "/models":
        return await handleModels();
      case "/model/describe":
        return await handleModelDescribe(url);
      case "/model/run":
        return await handleModelRun(req);
      case "/workflows":
        return await handleWorkflows();
      case "/data":
        return await handleData(url);
      case "/runs":
        return await handleRuns();
      case "/extensions":
        return await handleExtensions();
      default:
        return notFound();
    }
  } catch (err) {
    // Reconnect on next request if the connection dropped
    if (client && !client.connected) {
      client = null;
    }
    return errorResponse(err);
  }
}

// ── Start ────────────────────────────────────────────────────────────────────

Deno.serve({ port: PORT, hostname: "127.0.0.1" }, handler);
