#!/usr/bin/env node
/**
 * ImagePipeline MCP server.
 *
 * Exposes the ImagePipeline API as Model Context Protocol tools so an AI agent
 * can generate, edit, and transform images directly. Every tool blocks until the
 * job is done and returns a small JSON payload: the result URL, status, cost, and
 * a machine-readable error_code on failure.
 *
 * Run:  IMAGEPIPELINE_API_KEY=ip_live_xxx imagepipeline-mcp
 */

import { readFile } from "node:fs/promises";
import { basename } from "node:path";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ImagePipeline } from "@imagepipeline/sdk";
import type { Job } from "@imagepipeline/sdk";
import { z } from "zod";

const API_KEY = process.env.IMAGEPIPELINE_API_KEY ?? process.env.IMAGEPIPELINE_KEY;
if (!API_KEY) {
  // Fail fast and loud — stdio servers are otherwise silent.
  console.error("[imagepipeline-mcp] IMAGEPIPELINE_API_KEY is not set. Refusing to start.");
  process.exit(1);
}

const BASE_URL = process.env.IMAGEPIPELINE_BASE_URL ?? "https://api.imagepipeline.io";
const ip = new ImagePipeline(API_KEY, BASE_URL);

// ── result helpers ────────────────────────────────────────────────────────────

type ToolResult = {
  content: { type: "text"; text: string }[];
  isError?: boolean;
};

function ok(data: unknown): ToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

function fail(e: unknown): ToolResult {
  const err = e as Record<string, unknown>;
  const payload = {
    ok: false,
    error: (err?.message as string) ?? String(e),
    // APIError.errorCode (sync) or Job failure_reason_code (async) when present.
    error_code: (err?.errorCode as string) ?? (err?.failureReasonCode as string) ?? null,
    retryable: (err?.retryable as boolean) ?? null,
  };
  return { content: [{ type: "text", text: JSON.stringify(payload, null, 2) }], isError: true };
}

/** Await an image/media Job and format it as a tool result. */
async function runJob(p: Promise<Job>): Promise<ToolResult> {
  try {
    const job = await p;
    return ok({
      ok: true,
      url: job.url,
      status: job.status,
      job_id: job.jobId,
      cost_usd: job.costUsd,
      result_mime_type: job.resultMimeType,
    });
  } catch (e) {
    return fail(e);
  }
}

const server = new McpServer({ name: "imagepipeline", version: "0.1.0" });

// ── shared schema fragments ───────────────────────────────────────────────────

const outputFormat = z
  .enum(["webp", "jpeg", "png"])
  .optional()
  .describe("Output image format. Default webp.");

// ── generation ────────────────────────────────────────────────────────────────

server.registerTool(
  "generate_image",
  {
    description:
      "Generate a brand-new image from a text prompt. WHEN TO USE: you have no source image and want to create one from a description. For editing an existing image, use edit_image instead.",
    inputSchema: {
      prompt: z.string().describe("Text description of the image to generate."),
      width: z.number().int().max(1024).optional().describe("Width in px, max 1024. Default 1024."),
      height: z.number().int().max(1024).optional().describe("Height in px, max 1024. Default 1024."),
      seed: z.number().int().optional().describe("Seed for reproducibility. -1 = random."),
      output_format: outputFormat,
    },
  },
  async (a) =>
    runJob(
      ip.generate.image({
        prompt: a.prompt,
        width: a.width,
        height: a.height,
        seed: a.seed,
        outputFormat: a.output_format,
      }),
    ),
);

server.registerTool(
  "generate_video",
  {
    description:
      "Animate a still image into a short video (image-to-video). WHEN TO USE: you have one image URL and want motion. Requires a public image URL — call upload_image first for local files.",
    inputSchema: {
      input_image: z.string().url().describe("Public URL of the image to animate."),
      prompt: z.string().optional().describe("Description of the desired motion."),
      duration_seconds: z.number().min(0.1).max(10).optional().describe("Clip length in seconds."),
    },
  },
  async (a) =>
    runJob(
      ip.generate.video({
        inputImage: a.input_image,
        prompt: a.prompt,
        durationSeconds: a.duration_seconds,
      }),
    ),
);

server.registerTool(
  "generate_speech",
  {
    description: "Convert text to speech (text-to-speech). Returns an audio URL.",
    inputSchema: {
      text: z.string().max(5000).describe("Text to synthesise."),
      language_id: z.string().optional().describe("Language code, e.g. 'en'. Default 'en'."),
    },
  },
  async (a) => runJob(ip.generate.speech({ text: a.text, languageId: a.language_id })),
);

// ── editing ───────────────────────────────────────────────────────────────────

server.registerTool(
  "edit_image",
  {
    description:
      "Edit an existing image with a natural-language instruction. WHEN TO USE: change something about a specific image you already have. For background-only swaps prefer change_background; for clothing swaps prefer tryon. Pass two URLs to combine images (e.g. person + product). Use mask_segment to restrict the edit to one region (call segment_image first to discover labels).",
    inputSchema: {
      prompt: z.string().describe("The edit instruction."),
      input_image: z
        .union([z.string().url(), z.array(z.string().url()).max(2)])
        .describe("One public image URL, or two URLs for multi-image edits."),
      mask_segment: z
        .string()
        .optional()
        .describe("Restrict the edit to this region label (from segment_image), e.g. 'upper-clothes'."),
      seed: z.number().int().optional(),
      output_format: outputFormat,
    },
  },
  async (a) =>
    runJob(
      ip.edit.image({
        prompt: a.prompt,
        inputImage: a.input_image,
        maskSegment: a.mask_segment,
        seed: a.seed,
        outputFormat: a.output_format,
      }),
    ),
);

server.registerTool(
  "segment_image",
  {
    description:
      "Detect clothing/body regions in an image and return their labels. WHEN TO USE: before a targeted edit_image call, to discover which mask_segment label to use. Does NOT modify the image.",
    inputSchema: {
      image_url: z.string().url().describe("Public URL of the image to segment."),
    },
  },
  async (a) => {
    try {
      const seg = await ip.segment.image(a.image_url);
      return ok({ ok: true, preview_url: seg.previewUrl, segments: seg.segments });
    } catch (e) {
      return fail(e);
    }
  },
);

// ── background ────────────────────────────────────────────────────────────────

server.registerTool(
  "remove_background",
  {
    description:
      "Remove the background from an image. WHEN TO USE: you want a transparent cutout, or the subject on a solid color. Returns cutout_url (transparent PNG) and, when recolor is given, a composited url.",
    inputSchema: {
      input_image: z.string().url().describe("Public URL of the image."),
      recolor: z.string().optional().describe("Hex background color, e.g. '#FFFFFF'. Omit for transparent cutout."),
      drop_shadow: z.boolean().optional().describe("Add a soft drop shadow (requires recolor)."),
    },
  },
  async (a) => {
    try {
      const job = await ip.background.remove({
        inputImage: a.input_image,
        recolor: a.recolor,
        dropShadow: a.drop_shadow,
      });
      return ok({ ok: true, cutout_url: job.cutoutUrl, url: job.url, status: job.status, cost_usd: job.costUsd });
    } catch (e) {
      return fail(e);
    }
  },
);

server.registerTool(
  "change_background",
  {
    description:
      "Replace the background of an image while keeping the subject pixel-perfect. WHEN TO USE: keep the subject, change the scene behind it. Describe the subject so it is preserved cleanly.",
    inputSchema: {
      input_image: z.string().url().describe("Public URL of the source image."),
      prompt: z.string().describe("The new background to generate."),
      subject_description: z.string().describe("Short description of the subject to preserve, e.g. 'glass bottle'."),
      output_format: outputFormat,
    },
  },
  async (a) =>
    runJob(
      ip.background.change({
        inputImage: a.input_image,
        prompt: a.prompt,
        subjectDescription: a.subject_description,
        outputFormat: a.output_format,
      }),
    ),
);

// ── enhance / branding ────────────────────────────────────────────────────────

server.registerTool(
  "upscale_image",
  {
    description:
      "Enhance/upscale an image. WHEN TO USE: increase resolution or sharpen. scale=1 enhances without resizing; 2-4 upscales.",
    inputSchema: {
      input_image: z.string().url().describe("Public URL of the image."),
      scale: z.number().int().min(1).max(4).optional().describe("1 (enhance) to 4 (4x). Default 4."),
      output_format: outputFormat,
    },
  },
  async (a) =>
    runJob(ip.upscale.image({ inputImage: a.input_image, scale: a.scale, outputFormat: a.output_format })),
);

server.registerTool(
  "stamp_logo",
  {
    description: "Overlay a logo onto an image at a chosen corner. Pure compositing, fast.",
    inputSchema: {
      input_image: z.string().url().describe("Public URL of the base image."),
      logo_url: z.string().url().describe("Public URL of the logo (PNG with transparency recommended)."),
      position: z
        .enum(["bottom_right", "bottom_left", "top_right", "top_left"])
        .optional()
        .describe("Corner placement. Default bottom_right."),
    },
  },
  async (a) =>
    runJob(ip.branding.logo({ inputImage: a.input_image, logoUrl: a.logo_url, position: a.position })),
);

// ── identity ──────────────────────────────────────────────────────────────────

server.registerTool(
  "tryon",
  {
    description:
      "Virtual try-on: dress a person in a clothing item, preserving their face/pose/body. WHEN TO USE: put a specific garment on a specific person.",
    inputSchema: {
      person_image: z.string().url().describe("Public URL of the person/model photo."),
      clothing_image: z.string().url().describe("Public URL of the clothing item."),
      gender: z.enum(["woman", "man"]).optional().describe("Default 'woman'."),
    },
  },
  async (a) =>
    runJob(
      ip.identity.tryon({
        personImage: a.person_image,
        clothingImage: a.clothing_image,
        gender: a.gender,
      }),
    ),
);

server.registerTool(
  "faceswap",
  {
    description: "Swap the face from a source image onto a target image.",
    inputSchema: {
      source: z.string().url().describe("Public URL of the face to swap in."),
      target: z.string().url().describe("Public URL of the image to swap onto."),
    },
  },
  async (a) => runJob(ip.identity.faceswap({ source: a.source, target: a.target })),
);

// ── upload & account (agent ergonomics) ───────────────────────────────────────

server.registerTool(
  "upload_image",
  {
    description:
      "Upload a LOCAL image file and get a public URL. WHEN TO USE: an operation needs a public image URL but you only have a local file path. Returns a url you can pass to the other tools.",
    inputSchema: {
      path: z.string().describe("Absolute path to a local image file."),
      filename: z.string().optional().describe("Override the uploaded filename."),
    },
  },
  async (a) => {
    try {
      const buf = await readFile(a.path);
      const blob = new Blob([buf]);
      const result = await ip.upload.image(blob, { filename: a.filename ?? basename(a.path) });
      return ok({ ok: true, url: result.url, filename: result.filename, size_bytes: result.sizeBytes });
    } catch (e) {
      return fail(e);
    }
  },
);

server.registerTool(
  "get_account",
  {
    description:
      "Get the current account: plan, remaining balance, and which operations the API key is allowed to use. WHEN TO USE: as a preflight check before expensive calls, or to explain capability/affordability to the user.",
    inputSchema: {},
  },
  async () => {
    try {
      const account = await ip.account();
      return ok({ ok: true, account });
    } catch (e) {
      return fail(e);
    }
  },
);

// ── boot ──────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("[imagepipeline-mcp] ready (stdio)");
}

main().catch((e) => {
  console.error("[imagepipeline-mcp] fatal:", e);
  process.exit(1);
});