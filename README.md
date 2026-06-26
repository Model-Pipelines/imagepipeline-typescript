# imagepipeline

Official TypeScript/JavaScript SDK for the [ImagePipeline API](https://docs.imagepipeline.io).

## Installation

```bash
npm install @imagepipeline/sdk
# or
pnpm add @imagepipeline/sdk
# or
yarn add @imagepipeline/sdk
```

## Use with an AI agent (MCP)

Driving ImagePipeline from an AI agent (Claude Desktop, Claude Code, or any [MCP](https://modelcontextprotocol.io) client)? Use the companion **[`@imagepipeline/mcp`](https://www.npmjs.com/package/@imagepipeline/mcp)** server — it exposes generation, editing, try-on, background, branding, and upload as agent tools. Each tool blocks until the job finishes and returns the result URL, cost, and a machine-readable `error_code`.

```bash
npm install -g @imagepipeline/mcp
```

Add it to your MCP client config (e.g. `claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "imagepipeline": {
      "command": "imagepipeline-mcp",
      "env": { "IMAGEPIPELINE_API_KEY": "ip_live_xxxxxxxxxxxx" }
    }
  }
}
```

See the [`@imagepipeline/mcp` README](https://www.npmjs.com/package/@imagepipeline/mcp) for the full tool list, and [AGENTS.md](https://github.com/Model-Pipelines/imagepipeline-typescript/blob/main/AGENTS.md) for agent usage tips.

## Quick Start

```typescript
import { ImagePipeline } from "@imagepipeline/sdk";

const ip = new ImagePipeline("ip_live_xxxxxxxxxxxx");

// Generate an image (awaits completion)
const result = await ip.generate.image({ prompt: "sunset over tokyo", width: 1024, height: 1024 });
console.log(result.url);

// Generate a video
const video = await ip.generate.video({
  inputImage: "https://example.com/photo.jpg",
  prompt: "cinematic motion, golden hour",
  durationSeconds: 3.0,
});
console.log(video.url);

// Text to speech
const speech = await ip.generate.speech({ text: "Hello from ImagePipeline!", languageId: "en" });
console.log(speech.url);

// Face swap
const swapped = await ip.identity.faceswap({
  source: "https://example.com/face.jpg",
  target: "https://example.com/scene.jpg",
});
console.log(swapped.url);

// Voice clone
const cloned = await ip.identity.voiceClone({
  text: "Say something in my voice.",
  referenceVoiceUrl: "https://example.com/sample.mp3",
});
console.log(cloned.url);

// Edit an image
const edited = await ip.edit.image({
  prompt: "change the background to a beach",
  inputImage: "https://example.com/photo.jpg",
});
console.log(edited.url);
```

## Async (non-blocking)

Pass `wait: false` to submit a job without polling:

```typescript
const job = await ip.generate.image({ prompt: "sunset over tokyo", wait: false });
console.log(job.jobId);

// Poll manually later
const done = await ip._transport.poll("generate/image/v1", job.jobId);
console.log(done.url);
```

## Webhooks

Pass a `callbackUrl` — the job is submitted and resolved immediately:

```typescript
const job = await ip.generate.image({
  prompt: "sunset over tokyo",
  callbackUrl: "https://yourserver.com/hooks/imagepipeline",
  wait: false,
});
console.log(job.jobId);
```

## Identity Profiles

```typescript
// Create a profile
const profile = await ip.identity.createProfile({
  name: "Alex",
  tags: ["fashion", "outdoor"],
  promptTemplate: "professional model, {{user_prompt}}, studio lighting",
  negativePrompt: "blurry, low quality",
  seedStrategy: "random",
});
const profileId = profile["profile_id"] as string;

// Use it in a job
const result = await ip.identity.lock({
  inputImage: "https://example.com/face.jpg",
  prompt: "wearing a red dress on a rooftop",
  profileId,
});

// List all profiles
const list = await ip.identity.listProfiles();

// Delete a profile
await ip.identity.deleteProfile(profileId);
```

## Creator Features

```typescript
// AI Model (Instamodel)
const model = await ip.identity.instamodel({
  faceImage: "https://example.com/face.jpg",
  prompt: "professional model, high fashion editorial, studio lighting",
  width: 768,
  height: 1024,
});

// Virtual Try-On — dress a person in a clothing item
const tryon = await ip.identity.tryon({
  personImage: "https://example.com/model.jpg",
  clothingImage: "https://example.com/shirt.jpg",
  gender: "woman",
});
console.log(tryon.url);
```

## Background & Branding

```typescript
// Background replacement — describe the subject so it's preserved cleanly
const bg = await ip.background.change({
  inputImage: "https://example.com/product.jpg",
  prompt: "minimal white marble surface, soft natural light",
  subjectDescription: "glass perfume bottle",
});
console.log(bg.url);

// Background removal — transparent cutout (job.cutoutUrl), or recolor onto a flat background
const cut = await ip.background.remove({ inputImage: "https://example.com/product.jpg" });
console.log(cut.cutoutUrl);

// Stamp a logo onto an image
const branded = await ip.branding.logo({
  inputImage: "https://example.com/photo.jpg",
  logoUrl: "https://example.com/logo.png",
  position: "bottom_right",
});
console.log(branded.url);

// Upscale / enhance (scale: 1 enhances without resizing; 2–4 upscales)
const hd = await ip.upscale.image({ inputImage: "https://example.com/photo.jpg", scale: 4 });
console.log(hd.url);
```

## Error Handling

```typescript
import {
  AuthenticationError,
  RateLimitError,
  JobFailedError,
  JobTimeoutError,
  APIError,
} from "@imagepipeline/sdk";

try {
  const result = await ip.generate.image({ prompt: "test" });
} catch (err) {
  if (err instanceof AuthenticationError) {
    console.error("Check your API key");
  } else if (err instanceof RateLimitError) {
    console.error(`Rate limited — retry after ${err.retryAfter}s`);
  } else if (err instanceof JobFailedError) {
    console.error(`Job ${err.jobId} failed: ${err.reason}`);
  } else if (err instanceof JobTimeoutError) {
    console.error(`Timed out after ${err.timeout}ms`);
  } else if (err instanceof APIError) {
    // err.errorCode is the stable machine-readable code, e.g. "INSUFFICIENT_BALANCE",
    // "INVALID_PARAMETERS", "NOT_FOUND" — use it for programmatic handling.
    console.error(`HTTP ${err.statusCode} (${err.errorCode}): ${err.message}`);
  }
}
```

## API Reference

| Resource | Method | Description |
|----------|--------|-------------|
| `ip.generate` | `.image({ prompt })` | Text-to-image |
| `ip.generate` | `.video({ inputImage, prompt })` | Image-to-video |
| `ip.generate` | `.speech({ text })` | Text-to-speech |
| `ip.generate` | `.generate3d({ imagePath })` | Image-to-3D |
| `ip.edit` | `.image({ prompt, inputImage? })` | Edit / instruct-pix2pix |
| `ip.background` | `.change({ inputImage, prompt, subjectDescription })` | Background replacement |
| `ip.background` | `.remove({ inputImage, recolor? })` | Background removal / cutout |
| `ip.upscale` | `.image({ inputImage, scale? })` | AI upscale / enhance |
| `ip.branding` | `.logo({ inputImage, logoUrl })` | Stamp a logo onto an image |
| `ip.branding` | `.template({ inputImage })` | Brand Scene Composer (palette-matched background) |
| `ip.identity` | `.faceswap({ source, target })` | Face swap |
| `ip.identity` | `.lock({ inputImage, prompt })` | Identity lock |
| `ip.identity` | `.replace({ inputImage, prompt })` | Identity replace |
| `ip.identity` | `.voiceClone({ text, referenceVoiceUrl })` | Voice clone |
| `ip.identity` | `.instamodel({ faceImage, prompt })` | AI influencer |
| `ip.identity` | `.tryon({ personImage, clothingImage })` | Virtual try-on |
| `ip.identity` | `.createProfile({ name })` | Create identity profile |
| `ip.identity` | `.getProfile(profileId)` | Fetch profile |
| `ip.identity` | `.listProfiles()` | List all profiles |
| `ip.identity` | `.deleteProfile(profileId)` | Delete profile |

All job methods accept:
- `wait?: boolean` — `true` (default) blocks until complete; `false` returns immediately
- `callbackUrl?: string` — webhook URL for async notifications
- `pollInterval?: number` — ms between polls (default: 3000)
- `timeout?: number` — max ms to wait (default: 300_000)

## Requirements

- Node.js 18+ (uses native `fetch`)

## License

MIT
