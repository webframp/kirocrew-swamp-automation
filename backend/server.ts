/**
 * Swamp Automation — KiroCrew app backend.
 *
 * A thin Deno HTTP server that talks to swamp serve via WebSocket (using the
 * @swamp-club/swamp-lib protocol) and exposes REST endpoints the dashboard
 * UI fetches from.
 *
 * Configuration precedence (highest to lowest):
 *   1. App config: ~/.kiro/crew/apps/swamp-automation/data/config.json
 *   2. Env vars: SWAMP_SERVE_URL, SWAMP_SERVER_TOKEN
 *   3. Swamp credential store: ~/.config/swamp/servers.json
 *   4. Defaults: ws://127.0.0.1:9090 (local serve or SSH tunnel)
 */

import { SwampQueryClient } from "./swamp_client.ts";

// ── Config ───────────────────────────────────────────────────────────────────

const DEFAULT_SERVE_URL = "ws://127.0.0.1:9090";
const PORT = parseInt(Deno.env.get("PORT") ?? "0", 10);
const HOME = Deno.env.get("HOME") ?? "/home/exedev";
const APP_CONFIG_PATH = `${HOME}/.kiro/crew/apps/swamp-automation/data/config.json`;

interface AppConfig {
  serveUrl?: string;
  serverToken?: string;
}

async function loadAppConfig(): Promise<AppConfig> {
  try {
    const raw = await Deno.readTextFile(APP_CONFIG_PATH);
    return JSON.parse(raw) as AppConfig;
  } catch {
    return {};
  }
}

function resolveServeUrl(appConfig: AppConfig): string {
  // 1. App config
  if (appConfig.serveUrl) return appConfig.serveUrl;
  // 2. Env var
  const envUrl = Deno.env.get("SWAMP_SERVE_URL");
  if (envUrl) return envUrl;
  // 3. Default
  return DEFAULT_SERVE_URL;
}

async function resolveToken(appConfig: AppConfig, serveUrl: string): Promise<string> {
  // 1. App config
  if (appConfig.serverToken) return appConfig.serverToken;
  // 2. Env var
  const envToken = Deno.env.get("SWAMP_SERVER_TOKEN");
  if (envToken) return envToken;
  // 3. Swamp credential store
  const credPath = `${HOME}/.config/swamp/servers.json`;
  try {
    const raw = await Deno.readTextFile(credPath);
    const creds = JSON.parse(raw);
    const httpUrl = serveUrl.replace("ws://", "http://").replace("wss://", "https://");
    const entry = creds[httpUrl] ?? creds[httpUrl.replace(/\/$/, "")];
    if (entry?.token) return entry.token;
  } catch {
    // No credential file
  }
  return "";
}

// ── Client ───────────────────────────────────────────────────────────────────

let client: SwampQueryClient | null = null;
let currentServeUrl = "";
let lastConnectFailure = 0;
const CONNECT_COOLDOWN_MS = 5000; // Don't retry for 5s after a failure

async function getClient(): Promise<SwampQueryClient> {
  // Fast-fail if we recently failed to connect
  const now = Date.now();
  if (lastConnectFailure && (now - lastConnectFailure) < CONNECT_COOLDOWN_MS) {
    throw new Error(`Serve unreachable at ${currentServeUrl || 'unknown'} (retrying in ${Math.ceil((CONNECT_COOLDOWN_MS - (now - lastConnectFailure)) / 1000)}s)`);
  }

  const appConfig = await loadAppConfig();
  const serveUrl = resolveServeUrl(appConfig);

  // Reconnect if URL changed
  if (client && currentServeUrl !== serveUrl) {
    client.close();
    client = null;
    lastConnectFailure = 0; // Reset cooldown on URL change
  }

  if (client?.connected) return client;

  const token = await resolveToken(appConfig, serveUrl);
  currentServeUrl = serveUrl;
  client = new SwampQueryClient({
    url: serveUrl,
    token: token || undefined,
    connectTimeoutMs: 5000,
  });
  try {
    await client.connect();
    lastConnectFailure = 0;
    return client;
  } catch (err) {
    lastConnectFailure = Date.now();
    client = null;
    throw new Error(`Cannot connect to swamp serve at ${serveUrl}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

// ── Routes ───────────────────────────────────────────────────────────────────

async function handleStatus(): Promise<Response> {
  let c: SwampQueryClient;
  try {
    c = await getClient();
  } catch (err) {
    // Serve unreachable — return empty state with error info
    return json({
      models: [], workflows: [], data: [], runs: [], extensions: [],
      serve: { running: false, error: err instanceof Error ? err.message : String(err) },
    });
  }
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
      ? parseInt(new URL(currentServeUrl.replace("ws", "http")).port || "9090", 10)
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
  const rawLimit = parseInt(url.searchParams.get("limit") ?? "20", 10);
  const limit = isNaN(rawLimit) ? 20 : Math.max(1, Math.min(rawLimit, 200));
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
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "invalid JSON body" }, 400); }
  const { model, method, input } = body as { model?: string; method?: string; input?: Record<string, unknown> };
  if (!model || !method) return json({ error: "model and method required" }, 400);
  let c: SwampQueryClient;
  try { c = await getClient(); } catch (err) { return errorResponse(err); }
  const payload: Record<string, unknown> = { modelOrType: model, method };
  if (input && typeof input === "object") payload.input = input;
  const result = await c.request("model.method.run", payload);
  return json(result);
}

async function handleWorkflowRun(req: Request): Promise<Response> {
  if (req.method !== "POST") return json({ error: "POST required" }, 405);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "invalid JSON body" }, 400); }
  const { workflow, inputs } = body as { workflow?: string; inputs?: Record<string, unknown> };
  if (!workflow) return json({ error: "workflow name required" }, 400);
  let c: SwampQueryClient;
  try { c = await getClient(); } catch (err) { return errorResponse(err); }
  const payload: Record<string, unknown> = { workflowIdOrName: workflow };
  if (inputs && typeof inputs === "object") payload.inputs = inputs;
  const result = await c.request("workflow.run", payload);
  return json(result);
}

function handleHealth(): Response {
  return json({ ok: true, serveUrl: currentServeUrl || DEFAULT_SERVE_URL, connected: client?.connected ?? false });
}

async function handleGetConfig(): Promise<Response> {
  const appConfig = await loadAppConfig();
  const serveUrl = resolveServeUrl(appConfig);
  return json({
    serveUrl,
    hasToken: !!(appConfig.serverToken || Deno.env.get("SWAMP_SERVER_TOKEN")),
    source: appConfig.serveUrl ? 'app-config' : Deno.env.get("SWAMP_SERVE_URL") ? 'env' : 'default',
    connected: client?.connected ?? false,
  });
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
      case "/config":
        return await handleGetConfig();
      case "/status":
        return await handleStatus();
      case "/models":
        return await handleModels();
      case "/model/describe":
        return await handleModelDescribe(url);
      case "/model/run":
        return await handleModelRun(req);
      case "/workflow/run":
        return await handleWorkflowRun(req);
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
