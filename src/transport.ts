/** Low-level HTTP transport used by all resource classes. */

import {
  APIError,
  AuthenticationError,
  JobFailedError,
  JobTimeoutError,
  RateLimitError,
} from "./errors.js";
import { Job, JobOptions, UploadResult, jobFromResponse } from "./types.js";

const DEFAULT_BASE_URL = "https://api.imagepipeline.io";
const DEFAULT_POLL_INTERVAL = 3_000;
const DEFAULT_TIMEOUT = 300_000;
const SDK_VERSION = "0.4.0";

export class Transport {
  private readonly baseUrl: string;
  private readonly httpTimeout: number;
  private readonly headers: Record<string, string>;

  constructor(apiKey: string, baseUrl = DEFAULT_BASE_URL, httpTimeout = 30_000) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.httpTimeout = httpTimeout;
    this.headers = {
      "X-API-Key": apiKey,
      "Content-Type": "application/json",
      "User-Agent": `imagepipeline-typescript/${SDK_VERSION}`,
    };
  }

  async post(path: string, body: unknown): Promise<Record<string, unknown>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.httpTimeout);
    try {
      const resp = await fetch(`${this.baseUrl}${path}`, {
        method: "POST",
        headers: this.headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      return this.handle(resp);
    } finally {
      clearTimeout(timer);
    }
  }

  async get(path: string): Promise<Record<string, unknown>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.httpTimeout);
    try {
      const resp = await fetch(`${this.baseUrl}${path}`, {
        method: "GET",
        headers: this.headers,
        signal: controller.signal,
      });
      return this.handle(resp);
    } finally {
      clearTimeout(timer);
    }
  }

  async delete(path: string): Promise<void> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.httpTimeout);
    try {
      const resp = await fetch(`${this.baseUrl}${path}`, {
        method: "DELETE",
        headers: this.headers,
        signal: controller.signal,
      });
      if (!resp.ok && resp.status !== 204) {
        await this.handle(resp);
      }
    } finally {
      clearTimeout(timer);
    }
  }

  /** POST multipart/form-data — used by the upload endpoint. */
  async postFile(path: string, file: Blob | File, filename: string): Promise<UploadResult> {
    const form = new FormData();
    form.append("file", file, filename);

    // Omit Content-Type so the browser/Node sets it with the multipart boundary
    const { "Content-Type": _ct, ...headersWithoutCt } = this.headers;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.httpTimeout);
    try {
      const resp = await fetch(`${this.baseUrl}${path}`, {
        method: "POST",
        headers: headersWithoutCt,
        body: form,
        signal: controller.signal,
      });
      const data = await this.handle(resp);
      return {
        url: String(data["url"]),
        filename: String(data["filename"]),
        contentType: String(data["content_type"]),
        sizeBytes: Number(data["size_bytes"]),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  private async handle(resp: Response): Promise<Record<string, unknown>> {
    if (resp.status === 401) throw new AuthenticationError();
    if (resp.status === 429) {
      const retryAfter = parseInt(resp.headers.get("Retry-After") ?? "60", 10);
      throw new RateLimitError(retryAfter);
    }
    if (resp.status === 204) return {};
    if (!resp.ok) {
      // The API returns { error, error_code, message, ... } at the top level.
      // Fall back to the legacy `detail` key, then the status text.
      let message = resp.statusText;
      let errorCode: string | null = null;
      try {
        const json = (await resp.json()) as Record<string, unknown>;
        message = String(json["message"] ?? json["error"] ?? json["detail"] ?? message);
        errorCode = (json["error_code"] as string) ?? null;
      } catch {
        // ignore JSON parse error
      }
      throw new APIError(resp.status, message, errorCode);
    }
    return resp.json() as Promise<Record<string, unknown>>;
  }

  /** Submit a job (POST) then poll until complete. */
  async submitAndPoll(endpoint: string, body: unknown, opts: JobOptions = {}): Promise<Job> {
    const data = await this.post(`/${endpoint}`, body);
    const jobId = String(data["job_id"]);
    return this.poll(endpoint, jobId, opts);
  }

  /** POST to an endpoint and return a queued Job immediately. */
  async submit(endpoint: string, body: unknown): Promise<Job> {
    const data = await this.post(`/${endpoint}`, body);
    return jobFromResponse(data, endpoint);
  }

  /** Poll /status/{jobId} until the job completes or times out. */
  async poll(endpoint: string, jobId: string, opts: JobOptions = {}): Promise<Job> {
    const interval = opts.pollInterval ?? DEFAULT_POLL_INTERVAL;
    const timeout = opts.timeout ?? DEFAULT_TIMEOUT;
    const deadline = Date.now() + timeout;

    while (Date.now() < deadline) {
      const data = await this.get(`/${endpoint}/status/${jobId}`);
      const status = data["status"] as string;

      if (status === "completed") return jobFromResponse(data, endpoint);
      if (status === "failed") throw new JobFailedError(jobId, (data["error"] as string) ?? null);

      await new Promise((resolve) => setTimeout(resolve, interval));
    }
    throw new JobTimeoutError(jobId, timeout);
  }
}
