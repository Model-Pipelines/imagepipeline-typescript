/** Core types shared across the SDK. */

export type JobStatus =
  | "queued"
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled";

/** Represents a submitted or completed job. */
export interface Job {
  /** The unique job identifier. */
  jobId: string;
  /** Current status of the job. */
  status: JobStatus;
  /** The API endpoint that was called. */
  endpoint: string;
  /** Result URL when status is "completed". */
  url: string | null;
  /** Error message when status is "failed". */
  error: string | null;
  /** Processing progress as a percentage (0–100). */
  progress: number | null;
  /** MIME type of the output, e.g. "image/webp", "video/mp4", "audio/wav". */
  resultMimeType: string | null;
  /** Seconds spent waiting in the queue. */
  queueWaitSeconds: number | null;
  /** Seconds spent in inference. */
  inferenceTimeSeconds: number | null;
  /** Total elapsed time from queue entry to completion. */
  totalElapsedSeconds: number | null;
  /** Estimated processing time returned at submission. */
  estimatedTimeSeconds: number | null;
  /** Total processing time in seconds (excludes queue wait). */
  processingTimeSeconds: number | null;
  /** Position in the queue (enterprise plans). */
  queuePosition: number | null;
  /** Detailed queue backlog metrics (enterprise plans). */
  queueMetrics: Record<string, unknown> | null;
  /** Upgrade hint shown to non-enterprise users instead of queue metrics. */
  queueMetricsHint: string | null;
  /** Machine-readable failure reason when status is "failed". */
  failureReasonCode: string | null;
  /** Whether the failure is transient and safe to retry. */
  retryable: boolean | null;
  /** Non-fatal warnings generated during processing. */
  warnings: string[] | null;
  /** SHA-256 of the prompt. Use for deduplication or reproducing a result. */
  promptHash: string | null;
  /** Cost of this job in USD. Zero for failed jobs. */
  costUsd: number | null;
  /** Remaining account balance in USD after this job. */
  balanceRemainingUsd: number | null;
  /** Transparent PNG cutout URL — present on completed background-removal jobs. */
  cutoutUrl: string | null;
}

/** Options common to all job-submitting methods. */
export interface JobOptions {
  /** Webhook URL to receive a POST when the job completes. */
  callbackUrl?: string;
  /** If true (default), poll until complete and resolve with a finished Job. */
  wait?: boolean;
  /** How often to poll for status, in milliseconds (default: 3000). */
  pollInterval?: number;
  /** Max ms to wait before throwing TimeoutError (default: 300_000). */
  timeout?: number;
}

/** Result of a file upload. */
export interface UploadResult {
  /** Permanent CDN URL — pass this to any endpoint that accepts an image URL. */
  url: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
}

/** A single detected segment from image segmentation. */
export interface SegmentItem {
  /** Fixed label string — pass as `maskSegment` in edit requests. */
  label: string;
  /** Human-readable display name suitable for picker UIs. */
  display: string;
}

/** Result of image segmentation. */
export interface SegmentResult {
  /** Coloured segmentation overlay blended with the original image. */
  previewUrl: string;
  /** Detected segments (background excluded). */
  segments: SegmentItem[];
}

/** @internal Build a Job from a raw API status response. */
export function jobFromResponse(data: Record<string, unknown>, endpoint: string): Job {
  return {
    jobId: String(data["job_id"] ?? ""),
    status: (data["status"] as JobStatus) ?? "queued",
    endpoint,
    url: (data["result_url"] as string) ?? null,
    error: (data["error"] as string) ?? null,
    progress: (data["progress"] as number) ?? null,
    resultMimeType: (data["result_mime_type"] as string) ?? null,
    queueWaitSeconds: (data["queue_wait_seconds"] as number) ?? null,
    inferenceTimeSeconds: (data["inference_time_seconds"] as number) ?? null,
    totalElapsedSeconds: (data["total_elapsed_seconds"] as number) ?? null,
    estimatedTimeSeconds: (data["estimated_time_seconds"] as number) ?? null,
    processingTimeSeconds: (data["processing_time_seconds"] as number) ?? null,
    queuePosition: (data["queue_position"] as number) ?? null,
    queueMetrics: (data["queue_metrics"] as Record<string, unknown>) ?? null,
    queueMetricsHint: (data["queue_metrics_hint"] as string) ?? null,
    failureReasonCode: (data["failure_reason_code"] as string) ?? null,
    retryable: (data["retryable"] as boolean) ?? null,
    warnings: (data["warnings"] as string[]) ?? null,
    promptHash: (data["prompt_hash"] as string) ?? null,
    costUsd: (data["cost_usd"] as number) ?? null,
    balanceRemainingUsd: (data["balance_remaining_usd"] as number) ?? null,
    cutoutUrl: (data["cutout_url"] as string) ?? null,
  };
}
