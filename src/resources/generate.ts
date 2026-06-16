/** Generate resource: image, video, speech, 3d. */

import { Transport } from "../transport.js";
import { Job, JobOptions } from "../types.js";

export interface GenerateImageParams extends JobOptions {
  prompt: string;
  width?: number;
  height?: number;
  seed?: number;
  outputFormat?: "webp" | "jpeg" | "png";
  numInferenceSteps?: number;
  guidanceScale?: number;
  /**
   * Run the prompt through a lightweight AI enhancer before generation.
   * Expands terse prompts into detailed visual descriptions. Adds ~1–2 s.
   */
  enhancePrompt?: boolean;
  /** Public URL of your company logo (PNG/WebP). Stamped at bottom-right at 50% opacity. */
  logoUrl?: string;
  profileId?: string;
}

export interface GenerateVideoParams extends JobOptions {
  inputImage: string;
  prompt?: string;
  width?: number;
  height?: number;
  durationSeconds?: number;
  seed?: number;
}

export interface GenerateSpeechParams extends JobOptions {
  text: string;
  languageId?: string;
  targetVoicePath?: string;
  maxNewTokens?: number;
  exaggeration?: number;
  applyWatermark?: boolean;
}

export interface Generate3dParams extends JobOptions {
  imagePath: string;
  mode?: string;
  meshSaveName?: string;
  paintedSaveName?: string;
  autoUnload?: boolean;
}

export class GenerateResource {
  constructor(private readonly t: Transport) {}

  /**
   * Generate an image from a text prompt using Z-Image Turbo.
   * @example
   * const result = await ip.generate.image({ prompt: "sunset over tokyo" });
   * console.log(result.url);
   */
  async image({
    prompt,
    width = 1024,
    height = 1024,
    seed = -1,
    outputFormat = "webp",
    numInferenceSteps,
    guidanceScale,
    enhancePrompt = false,
    logoUrl,
    profileId,
    callbackUrl,
    wait = true,
    ...pollOpts
  }: GenerateImageParams): Promise<Job> {
    const body: Record<string, unknown> = {
      prompt,
      width,
      height,
      seed,
      output_format: outputFormat,
      enhance_prompt: enhancePrompt,
    };
    if (numInferenceSteps !== undefined) body["num_inference_steps"] = numInferenceSteps;
    if (guidanceScale !== undefined) body["guidance_scale"] = guidanceScale;
    if (logoUrl) body["logo_url"] = logoUrl;
    if (profileId) body["profile_id"] = profileId;
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "generate/image/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }

  /**
   * Generate a video from an input image (image-to-video).
   */
  async video({
    inputImage,
    prompt = "make this image come alive, cinematic motion, smooth animation",
    width = 896,
    height = 512,
    durationSeconds = 2.0,
    seed = 42,
    callbackUrl,
    wait = true,
    ...pollOpts
  }: GenerateVideoParams): Promise<Job> {
    const body: Record<string, unknown> = {
      input_image: inputImage,
      prompt,
      width,
      height,
      duration_seconds: durationSeconds,
      seed,
    };
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "generate/video/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }

  /**
   * Convert text to speech.
   */
  async speech({
    text,
    languageId = "en",
    targetVoicePath,
    maxNewTokens = 256,
    exaggeration = 0.5,
    applyWatermark = true,
    callbackUrl,
    wait = true,
    ...pollOpts
  }: GenerateSpeechParams): Promise<Job> {
    const body: Record<string, unknown> = {
      text,
      language_id: languageId,
      max_new_tokens: maxNewTokens,
      exaggeration,
      apply_watermark: applyWatermark,
    };
    if (targetVoicePath) body["target_voice_path"] = targetVoicePath;
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "generate/speech/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }

  /**
   * Convert an image to a 3D mesh (Pro plan required).
   */
  async generate3d({
    imagePath,
    mode = "generate_and_paint",
    meshSaveName,
    paintedSaveName,
    autoUnload = true,
    callbackUrl,
    wait = true,
    ...pollOpts
  }: Generate3dParams): Promise<Job> {
    const body: Record<string, unknown> = { image_path: imagePath, mode, auto_unload: autoUnload };
    if (meshSaveName) body["mesh_save_name"] = meshSaveName;
    if (paintedSaveName) body["painted_save_name"] = paintedSaveName;
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "generate/3d/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }
}
