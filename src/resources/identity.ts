/** Identity resource: faceswap, lock, replace, voice_clone, instamodel, tryon, profiles. */

import { Transport } from "../transport.js";
import { Job, JobOptions } from "../types.js";

export interface FaceswapParams extends JobOptions {
  source: string;
  target: string;
  upscale?: number;
  restoreWeight?: number;
  profileId?: string;
}

export interface IdentityLockParams extends JobOptions {
  inputImage: string;
  prompt: string;
  width?: number;
  height?: number;
  seed?: number;
  profileId?: string;
}

export interface IdentityReplaceParams extends JobOptions {
  inputImage: string;
  prompt: string;
  width?: number;
  height?: number;
  seed?: number;
  profileId?: string;
}

export interface VoiceCloneParams extends JobOptions {
  text: string;
  referenceVoiceUrl: string;
  languageId?: string;
  maxNewTokens?: number;
  exaggeration?: number;
  applyWatermark?: boolean;
}

export interface InstamodelParams extends JobOptions {
  faceImage: string;
  prompt: string;
  width?: number;
  height?: number;
  seed?: number;
  outputFormat?: "webp" | "jpeg" | "png";
  negativePrompt?: string;
  profileId?: string;
}

export interface TryonParams extends JobOptions {
  /** Public URL of the person / model photo. */
  personImage: string;
  /** Public URL of the clothing item to try on. */
  clothingImage: string;
  /** `'woman'` (default) or `'man'`. */
  gender?: "woman" | "man";
  width?: number;
  height?: number;
  seed?: number;
  outputFormat?: "webp" | "jpeg" | "png";
  profileId?: string;
}

export interface CreateProfileParams {
  name: string;
  tags?: string[];
  description?: string;
  /**
   * Jinja2 template. Use `{{ user_prompt }}` as the placeholder for the caller's prompt.
   * @example `"{{ user_prompt }}, Caucasian woman, late 20s, blue eyes"`
   */
  promptTemplate?: string;
  /**
   * `'suffix'` (default) — template appended after caller's prompt.
   * `'prefix'` — template prepended before.
   */
  promptTemplateMode?: "suffix" | "prefix";
  negativePrompt?: string;
  cfgScale?: number;
  steps?: number;
  width?: number;
  height?: number;
  outputFormat?: "webp" | "jpeg" | "png";
  seedStrategy?: "random" | "fixed" | "user";
  fixedSeed?: number;
}

export class IdentityResource {
  constructor(private readonly t: Transport) {}

  /**
   * Swap the face from `source` onto `target`.
   */
  async faceswap({
    source,
    target,
    upscale = 1.5,
    restoreWeight = 0.5,
    profileId,
    callbackUrl,
    wait = true,
    ...pollOpts
  }: FaceswapParams): Promise<Job> {
    const body: Record<string, unknown> = { source, target, upscale, restore_weight: restoreWeight };
    if (profileId) body["profile_id"] = profileId;
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "identity/faceswap/image/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }

  /**
   * Preserve a person's identity while generating a new scene.
   */
  async lock({
    inputImage,
    prompt,
    width = 1024,
    height = 1024,
    seed = -1,
    profileId,
    callbackUrl,
    wait = true,
    ...pollOpts
  }: IdentityLockParams): Promise<Job> {
    const body: Record<string, unknown> = { input_image: inputImage, prompt, width, height, seed };
    if (profileId) body["profile_id"] = profileId;
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "identity/lock/image/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }

  /**
   * Replace the person/model in an image while preserving the background.
   */
  async replace({
    inputImage,
    prompt,
    width = 1024,
    height = 1024,
    seed = -1,
    profileId,
    callbackUrl,
    wait = true,
    ...pollOpts
  }: IdentityReplaceParams): Promise<Job> {
    const body: Record<string, unknown> = { input_image: inputImage, prompt, width, height, seed };
    if (profileId) body["profile_id"] = profileId;
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "identity/replace/image/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }

  /**
   * Clone a voice and synthesise speech.
   */
  async voiceClone({
    text,
    referenceVoiceUrl,
    languageId = "en",
    maxNewTokens = 256,
    exaggeration = 0.5,
    applyWatermark = true,
    callbackUrl,
    wait = true,
    ...pollOpts
  }: VoiceCloneParams): Promise<Job> {
    const body: Record<string, unknown> = {
      text,
      reference_voice_url: referenceVoiceUrl,
      language_id: languageId,
      max_new_tokens: maxNewTokens,
      exaggeration,
      apply_watermark: applyWatermark,
    };
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "identity/voice/clone/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }

  /**
   * Generate a consistent AI influencer / model image.
   */
  async instamodel({
    faceImage,
    prompt,
    width = 768,
    height = 1024,
    seed,
    outputFormat = "webp",
    negativePrompt,
    profileId,
    callbackUrl,
    wait = true,
    ...pollOpts
  }: InstamodelParams): Promise<Job> {
    const body: Record<string, unknown> = {
      input_face: faceImage,
      prompt,
      width,
      height,
      output_format: outputFormat,
    };
    if (seed !== undefined) body["seed"] = seed;
    if (negativePrompt) body["negative_prompt"] = negativePrompt;
    if (profileId) body["profile_id"] = profileId;
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "creator/instamodel/image/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }

  /**
   * Virtual try-on — dress a person in a clothing item.
   *
   * The person's face, pose, and body are preserved; only the clothing is
   * replaced with the item from `clothingImage`.
   *
   * @example
   * ```typescript
   * const result = await ip.identity.tryon({
   *   personImage: "https://example.com/model.jpg",
   *   clothingImage: "https://example.com/shirt.jpg",
   *   gender: "woman",
   * });
   * console.log(result.url);
   * ```
   */
  async tryon({
    personImage,
    clothingImage,
    gender = "woman",
    width = 832,
    height = 1248,
    seed = -1,
    outputFormat = "webp",
    profileId,
    callbackUrl,
    wait = true,
    ...pollOpts
  }: TryonParams): Promise<Job> {
    const body: Record<string, unknown> = {
      person_image: personImage,
      clothing_image: clothingImage,
      gender,
      width,
      height,
      seed,
      output_format: outputFormat,
    };
    if (profileId) body["profile_id"] = profileId;
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "creator/tryon/image/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }

  // ── Profiles ────────────────────────────────────────────────────────────

  /** Create an identity profile. Returns the raw profile dict including `profile_id`. */
  async createProfile({
    name,
    tags,
    description,
    promptTemplate,
    promptTemplateMode = "suffix",
    negativePrompt,
    cfgScale,
    steps,
    width,
    height,
    outputFormat,
    seedStrategy = "random",
    fixedSeed,
  }: CreateProfileParams): Promise<Record<string, unknown>> {
    const body: Record<string, unknown> = { name, seed_strategy: seedStrategy, prompt_template_mode: promptTemplateMode };
    if (tags) body["tags"] = tags;
    if (description) body["description"] = description;
    if (promptTemplate) body["prompt_template"] = promptTemplate;
    if (negativePrompt) body["negative_prompt"] = negativePrompt;
    if (cfgScale !== undefined) body["cfg_scale"] = cfgScale;
    if (steps !== undefined) body["steps"] = steps;
    if (width !== undefined) body["width"] = width;
    if (height !== undefined) body["height"] = height;
    if (outputFormat) body["output_format"] = outputFormat;
    if (fixedSeed !== undefined) body["fixed_seed"] = fixedSeed;
    return this.t.post("/profiles/v1", body);
  }

  /** Fetch a single identity profile by ID. */
  async getProfile(profileId: string): Promise<Record<string, unknown>> {
    return this.t.get(`/profiles/v1/${profileId}`);
  }

  /** List all identity profiles for the authenticated user. */
  async listProfiles(): Promise<Record<string, unknown>> {
    return this.t.get("/profiles/v1");
  }

  /** Delete an identity profile. */
  async deleteProfile(profileId: string): Promise<void> {
    return this.t.delete(`/profiles/v1/${profileId}`);
  }
}
