/** Top-level ImagePipeline client. */

import { Transport } from "./transport.js";
import {
  BackgroundResource,
  BrandingResource,
  EditResource,
  GenerateResource,
  IdentityResource,
  SegmentResource,
  UploadResource,
  UpscaleResource,
} from "./resources/index.js";

export { Job, JobStatus, JobOptions, UploadResult, SegmentItem, SegmentResult } from "./types.js";
export {
  ImagePipelineError,
  AuthenticationError,
  RateLimitError,
  JobFailedError,
  JobTimeoutError,
  APIError,
} from "./errors.js";
export {
  GenerateResource,
  IdentityResource,
  EditResource,
  BackgroundResource,
  BrandingResource,
  UpscaleResource,
  UploadResource,
  SegmentResource,
};
export type {
  GenerateImageParams,
  GenerateVideoParams,
  GenerateSpeechParams,
  Generate3dParams,
  FaceswapParams,
  IdentityLockParams,
  IdentityReplaceParams,
  VoiceCloneParams,
  InstamodelParams,
  TryonParams,
  CreateProfileParams,
  EditImageParams,
  BackgroundChangeParams,
  BackgroundRemoveParams,
  BrandingLogoParams,
  BrandingTemplateParams,
  UpscaleImageParams,
} from "./resources/index.js";

const DEFAULT_BASE_URL = "https://api.imagepipeline.io";

/**
 * Client for the ImagePipeline API.
 *
 * @example
 * ```typescript
 * import { ImagePipeline } from "imagepipeline";
 *
 * const ip = new ImagePipeline("ip_live_xxxxxxxxxxxx");
 *
 * // Generate an image
 * const result = await ip.generate.image({ prompt: "sunset over tokyo" });
 * console.log(result.url);
 *
 * // Upload a local file then use its URL
 * const upload = await ip.upload.image(fileBlob, { filename: "shirt.png" });
 *
 * // Virtual try-on
 * const tryon = await ip.identity.tryon({
 *   personImage: "https://example.com/model.jpg",
 *   clothingImage: upload.url,
 *   gender: "woman",
 * });
 *
 * // Segment an image to find label names for targeted editing
 * const seg = await ip.segment.image("https://example.com/person.jpg");
 * seg.segments.forEach(s => console.log(s.label, s.display));
 *
 * // Edit with mask — only the selected region is replaced
 * const edit = await ip.edit.image({
 *   inputImage: [personUrl, productUrl],
 *   prompt: "dress the person in the shirt from image 2",
 *   maskSegment: "upper-clothes",
 * });
 *
 * // Background change (subject is automatically preserved)
 * const bg = await ip.background.change({
 *   inputImage: "https://example.com/photo.jpg",
 *   prompt: "tropical beach at sunset",
 * });
 * ```
 */
export class ImagePipeline {
  /** Generate images, video, speech, and 3D objects. */
  readonly generate: GenerateResource;
  /** Identity operations: faceswap, lock, replace, voice clone, instamodel, tryon, profiles. */
  readonly identity: IdentityResource;
  /** Edit images with natural-language instructions. */
  readonly edit: EditResource;
  /** Replace image backgrounds. */
  readonly background: BackgroundResource;
  /** Generate branded logo images. */
  readonly branding: BrandingResource;
  /** Enhance / upscale images. */
  readonly upscale: UpscaleResource;
  /** Upload images to storage and receive a URL. */
  readonly upload: UploadResource;
  /** Segment an image to detect regions for targeted editing. */
  readonly segment: SegmentResource;

  /** @internal */
  readonly _transport: Transport;

  /**
   * @param apiKey - Your API key (starts with `ip_live_`).
   * @param baseUrl - Override the API base URL (useful for staging environments).
   * @param httpTimeout - Per-request HTTP timeout in milliseconds (default: 30_000).
   */
  constructor(
    apiKey: string,
    baseUrl = DEFAULT_BASE_URL,
    httpTimeout = 30_000,
  ) {
    this._transport = new Transport(apiKey, baseUrl, httpTimeout);
    this.generate = new GenerateResource(this._transport);
    this.identity = new IdentityResource(this._transport);
    this.edit = new EditResource(this._transport);
    this.background = new BackgroundResource(this._transport);
    this.branding = new BrandingResource(this._transport);
    this.upscale = new UpscaleResource(this._transport);
    this.upload = new UploadResource(this._transport);
    this.segment = new SegmentResource(this._transport);
  }

  /**
   * Fetch the current account: plan, remaining balance, and the operations this
   * API key is allowed to use. Useful as a preflight check before expensive calls.
   */
  async account(): Promise<Record<string, unknown>> {
    return this._transport.get("/v1/user/details");
  }
}
