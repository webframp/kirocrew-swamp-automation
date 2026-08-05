/**
 * Extended swamp serve client that adds request/response query operations
 * on top of the @swamp-club/swamp-lib protocol types.
 *
 * The upstream SwampClient handles streaming operations (workflow.run,
 * model.method.run). This module adds the request/response verbs the
 * dashboard needs: model.search, workflow.search, data.search, etc.
 */

import type {
  ServerMessage,
  ServerRequest,
} from "@swamp-club/swamp-lib";

export interface SwampQueryClientOptions {
  /** WebSocket URL for swamp serve (e.g. ws://127.0.0.1:9090) */
  url: string;
  /** Auth token in name.secret format, appended as ?token= */
  token?: string;
  /** Connection timeout in ms */
  connectTimeoutMs?: number;
  /** Request timeout in ms */
  requestTimeoutMs?: number;
}

/**
 * A request/response client for swamp serve's query operations.
 * Opens a WebSocket, sends typed requests, and resolves responses by id.
 */
export class SwampQueryClient {
  private url: string;
  private token?: string;
  private socket: WebSocket | null = null;
  private connectPromise: Promise<void> | null = null;
  private pending = new Map<
    string,
    { resolve: (data: Record<string, unknown>) => void; reject: (err: Error) => void; timer: number }
  >();
  private connectTimeoutMs: number;
  private requestTimeoutMs: number;

  constructor(options: SwampQueryClientOptions) {
    this.url = options.url;
    this.token = options.token;
    this.connectTimeoutMs = options.connectTimeoutMs ?? 10_000;
    this.requestTimeoutMs = options.requestTimeoutMs ?? 30_000;
  }

  /** Opens the WebSocket connection. Reuses if already open. */
  connect(): Promise<void> {
    if (this.socket?.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }
    if (this.connectPromise) return this.connectPromise;

    const wsUrl = this.token
      ? (() => { const u = new URL(this.url); u.searchParams.set("token", this.token); return u.href.replace("http://", "ws://").replace("https://", "wss://") })()
      : this.url;

    this.connectPromise = new Promise<void>((resolve, reject) => {
      const socket = new WebSocket(wsUrl);

      const timer = setTimeout(() => {
        try { socket.close(); } catch { /* already closed */ }
        this.connectPromise = null;
        reject(new Error(`Connection timeout after ${this.connectTimeoutMs}ms`));
      }, this.connectTimeoutMs);

      socket.onopen = () => {
        clearTimeout(timer);
        this.socket = socket;
        this.connectPromise = null;
        resolve();
      };

      socket.onerror = (event) => {
        clearTimeout(timer);
        try { socket.close(); } catch { /* already closed */ }
        this.connectPromise = null;
        const msg = event instanceof ErrorEvent
          ? event.message
          : "WebSocket connection failed";
        reject(new Error(msg));
      };

      socket.onmessage = (event) => {
        this.handleMessage(event.data as string);
      };

      socket.onclose = () => {
        this.socket = null;
        this.connectPromise = null;
        for (const [id, pending] of this.pending) {
          clearTimeout(pending.timer);
          pending.reject(new Error("WebSocket closed"));
          this.pending.delete(id);
        }
      };
    });

    return this.connectPromise;
  }

  /** Closes the WebSocket. */
  close(): void {
    this.socket?.close();
    this.socket = null;
  }

  /** Whether the WebSocket is currently open. */
  get connected(): boolean {
    return this.socket?.readyState === WebSocket.OPEN;
  }

  /**
   * Sends a request and waits for the matching response by id.
   * Returns the payload.data from the response.
   */
  async request(
    type: string,
    payload?: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    await this.connect();
    const id = crypto.randomUUID();

    const msg: Record<string, unknown> = { type, id };
    if (payload !== undefined) {
      msg.payload = payload;
    }

    return new Promise<Record<string, unknown>>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Request timeout: ${type} after ${this.requestTimeoutMs}ms`));
      }, this.requestTimeoutMs) as unknown as number;

      this.pending.set(id, {
        resolve: (data) => {
          clearTimeout(timer);
          resolve(data);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
        timer,
      });

      this.socket!.send(JSON.stringify(msg));
    });
  }

  // ── Convenience methods ──────────────────────────────────────────────────

  modelSearch(query?: string) {
    return this.request("model.search", query ? { query } : undefined);
  }

  modelGet(nameOrId: string) {
    return this.request("model.get", { modelIdOrName: nameOrId });
  }

  workflowSearch(query?: string) {
    return this.request("workflow.search", query ? { query } : undefined);
  }

  workflowRunSearch(workflowIdOrName?: string) {
    return this.request(
      "workflow.run.search",
      workflowIdOrName ? { workflowIdOrName } : undefined,
    );
  }

  workflowHistorySearch(workflowIdOrName?: string) {
    return this.request(
      "workflow.history.search",
      workflowIdOrName ? { workflowIdOrName } : undefined,
    );
  }

  dataSearch(query?: string, model?: string, limit?: number) {
    const payload: Record<string, unknown> = {};
    if (query !== undefined) payload.query = query;
    if (model !== undefined) payload.model = model;
    if (limit !== undefined && !isNaN(limit)) payload.limit = limit;
    return this.request("data.search", Object.keys(payload).length ? payload : undefined);
  }

  extensionList() {
    return this.request("extension.list");
  }

  datastoreStatus() {
    return this.request("datastore.status");
  }

  // ── Internal ─────────────────────────────────────────────────────────────

  private handleMessage(data: string): void {
    let msg: ServerMessage;
    try {
      msg = JSON.parse(data) as ServerMessage;
    } catch {
      return;
    }

    const pending = this.pending.get(msg.id);
    if (!pending) return;

    // Error response
    if (msg.type === "error") {
      this.pending.delete(msg.id);
      const err = msg.error;
      pending.reject(new Error(`${err.code}: ${err.message}`));
      return;
    }

    // Request/response types carry payload.data
    if ("payload" in msg && msg.payload) {
      this.pending.delete(msg.id);
      pending.resolve((msg.payload as { data: Record<string, unknown> }).data);
      return;
    }
  }
}
