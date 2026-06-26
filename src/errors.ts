/** Errors raised by the ImagePipeline SDK. */

export class ImagePipelineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImagePipelineError";
  }
}

export class AuthenticationError extends ImagePipelineError {
  constructor() {
    super("Invalid or missing API key.");
    this.name = "AuthenticationError";
  }
}

export class RateLimitError extends ImagePipelineError {
  /** Seconds to wait before retrying. */
  readonly retryAfter: number;

  constructor(retryAfter = 60) {
    super(`Rate limit exceeded. Retry after ${retryAfter}s.`);
    this.name = "RateLimitError";
    this.retryAfter = retryAfter;
  }
}

export class JobFailedError extends ImagePipelineError {
  readonly jobId: string;
  readonly reason: string | null;

  constructor(jobId: string, reason: string | null = null) {
    super(`Job ${jobId} failed: ${reason ?? "unknown error"}`);
    this.name = "JobFailedError";
    this.jobId = jobId;
    this.reason = reason;
  }
}

export class JobTimeoutError extends ImagePipelineError {
  readonly jobId: string;
  readonly timeout: number;

  constructor(jobId: string, timeout: number) {
    super(`Job ${jobId} did not complete within ${timeout}ms.`);
    this.name = "JobTimeoutError";
    this.jobId = jobId;
    this.timeout = timeout;
  }
}

export class APIError extends ImagePipelineError {
  readonly statusCode: number;
  /**
   * Stable machine-readable code from the API body, e.g. `"INVALID_PARAMETERS"`,
   * `"INSUFFICIENT_BALANCE"`, `"NOT_FOUND"`. `null` if the body had no error_code.
   */
  readonly errorCode: string | null;

  constructor(statusCode: number, message: string, errorCode: string | null = null) {
    super(`HTTP ${statusCode}: ${message}`);
    this.name = "APIError";
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}
