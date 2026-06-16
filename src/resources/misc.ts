/** Edit, background, branding, upscale, upload, and segment resources. */

import { Transport } from "../transport.js";
import { Job, JobOptions, SegmentItem, SegmentResult, UploadResult } from "../types.js";

export interface EditImageParams extends JobOptions {
  prompt: string;
  inputImage?: string | string[];
  mode?: string;
  width?: number;
  height?: number;
  seed?: number;
  outputFormat?: "webp" | "jpeg" | "png";
  numInferenceSteps?: number;
  guidanceScale?: number;
  refineStrength?: number;
  fasterInference?: boolean;
  cfgNormStrength?: number;
  productSaturation?: number;
  /**
   * Segment label to use as an edit mask. Only this region is taken from the edited output;
   * everything else is composited from the original image.
   *
   * Pass any label from the fixed vocabulary, or a region alias:
   * - Labels: `upper-clothes` · `pants` · `skirt` · `dress` · `belt` · `left-shoe` · `right-shoe`
   *           · `hat` · `bag` · `scarf` · `hair` · `face` · `left-arm` · `right-arm`
   *           · `left-leg` · `right-leg` · `sunglasses`
   * - Aliases: `clothing` · `person` · `background`
   */
  maskSegment?: string;
  /** Gaussian blur radius in pixels for the mask edge (0–64). Default 8. */
  maskFeatherPx?: number;
  palette?: string[];
  negativePrompt?: string;
  profileId?: string;
}

export class EditResource {
  constructor(private readonly t: Transport) {}

  /**
   * Edit an existing image with a natural-language instruction.
   *
   * Pass one image URL for single-image editing, or an array of two URLs for
   * multi-image editing (e.g. person + clothing).
   *
   * @example
   * ```typescript
   * // Single image edit
   * const result = await ip.edit.image({
   *   prompt: "make the background a tropical beach",
   *   inputImage: "https://example.com/photo.jpg",
   * });
   *
   * // Multi-image (clothing transfer)
   * const result = await ip.edit.image({
   *   inputImage: [personUrl, productUrl],
   *   prompt: "dress the person in the shirt from image 2",
   *   maskSegment: "upper-clothes",
   * });
   * ```
   */
  async image({
    prompt,
    inputImage,
    mode,
    width,
    height,
    seed = -1,
    outputFormat = "webp",
    numInferenceSteps,
    guidanceScale,
    refineStrength,
    fasterInference = true,
    cfgNormStrength,
    productSaturation,
    maskSegment,
    maskFeatherPx,
    palette,
    negativePrompt,
    profileId,
    callbackUrl,
    wait = true,
    ...pollOpts
  }: EditImageParams): Promise<Job> {
    const body: Record<string, unknown> = {
      prompt,
      seed,
      output_format: outputFormat,
      faster_inference: fasterInference,
    };
    if (inputImage !== undefined) body["input_image"] = inputImage;
    if (mode) body["mode"] = mode;
    if (width !== undefined) body["width"] = width;
    if (height !== undefined) body["height"] = height;
    if (numInferenceSteps !== undefined) body["num_inference_steps"] = numInferenceSteps;
    if (guidanceScale !== undefined) body["guidance_scale"] = guidanceScale;
    if (refineStrength !== undefined) body["refine_strength"] = refineStrength;
    if (cfgNormStrength !== undefined) body["cfg_norm_strength"] = cfgNormStrength;
    if (productSaturation !== undefined) body["product_saturation"] = productSaturation;
    if (maskSegment) body["mask_segment"] = maskSegment;
    if (maskFeatherPx !== undefined) body["mask_feather_px"] = maskFeatherPx;
    if (palette) body["palette"] = palette;
    if (negativePrompt) body["negative_prompt"] = negativePrompt;
    if (profileId) body["profile_id"] = profileId;
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "edit/image/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }
}

export interface BackgroundChangeParams extends JobOptions {
  /** Public URL of the source image. */
  inputImage: string;
  /** Description of the new background or scene. */
  prompt: string;
  /**
   * Short description of the main subject to preserve — e.g. `"person"`, `"glass bottle"`,
   * `"sneakers"`. Helps the segmentation model identify what to keep.
   */
  subjectDescription: string;
  /**
   * Isolate the subject and composite it back over the new background (default true).
   * Preserves subject edges cleanly.
   */
  useSegmentation?: boolean;
  /** Colour correction strength (0.0–1.0). Reduces background colour drift. */
  toneCorrection?: number;
  /** Whether the image contains visible text. Set false to skip text detection and save ~2–3 s. */
  hasText?: boolean;
  /** Brand colour palette as hex codes blended into the background. */
  palette?: string[];
  /** Diffusion steps (default 8). */
  numInferenceSteps?: number;
  /** CFG scale (default 4.0). */
  trueCfgScale?: number;
  /** Enable faster inference mode (default true). */
  fasterInference?: boolean;
  /**
   * Lighting harmonization strength (0.0–1.0). Shifts the subject's lighting to match
   * the generated background. `0.7` is a good starting point. Omit to disable.
   */
  harmonizeStrength?: number;
  seed?: number;
  outputFormat?: "webp" | "jpeg" | "png";
}

export class BackgroundResource {
  constructor(private readonly t: Transport) {}

  /**
   * Replace the background of an image while preserving the subject.
   *
   * The subject (person, product, etc.) is automatically segmented and
   * composited from the original — no quality loss on the subject.
   */
  async change({
    inputImage,
    prompt,
    subjectDescription,
    useSegmentation = true,
    toneCorrection,
    hasText,
    palette,
    numInferenceSteps,
    trueCfgScale,
    fasterInference,
    harmonizeStrength,
    seed = -1,
    outputFormat = "webp",
    callbackUrl,
    wait = true,
    ...pollOpts
  }: BackgroundChangeParams): Promise<Job> {
    const body: Record<string, unknown> = {
      input_image: inputImage,
      prompt,
      subject_description: subjectDescription,
      use_segmentation: useSegmentation,
      seed,
      output_format: outputFormat,
    };
    if (toneCorrection !== undefined) body["tone_correction"] = toneCorrection;
    if (hasText !== undefined) body["has_text"] = hasText;
    if (palette) body["palette"] = palette;
    if (numInferenceSteps !== undefined) body["num_inference_steps"] = numInferenceSteps;
    if (trueCfgScale !== undefined) body["true_cfg_scale"] = trueCfgScale;
    if (fasterInference !== undefined) body["faster_inference"] = fasterInference;
    if (harmonizeStrength !== undefined) body["harmonize_strength"] = harmonizeStrength;
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "background/change/image/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }

  /**
   * Remove the background from an image using BiRefNet (best-in-class for hair and fine edges).
   *
   * Always returns a transparent PNG cutout (`job.cutoutUrl`). When `recolor` is provided,
   * also returns a flat-background composite (`job.url`).
   *
   * @example
   * ```typescript
   * // Transparent cutout only
   * const job = await ip.background.remove({ inputImage: "https://example.com/photo.jpg" });
   * console.log(job.cutoutUrl); // transparent PNG
   *
   * // With solid background color + drop shadow
   * const job = await ip.background.remove({
   *   inputImage: "https://example.com/photo.jpg",
   *   recolor: "#FFFFFF",
   *   dropShadow: true,
   * });
   * console.log(job.url); // composited result
   * ```
   */
  async remove({
    inputImage,
    recolor,
    dropShadow = false,
    shadowOpacity = 0.38,
    shadowBlur = 0.018,
    shadowDy = 0.022,
    shadowDx = 0.004,
    outputFormat = "png",
    callbackUrl,
    wait = true,
    ...pollOpts
  }: BackgroundRemoveParams): Promise<Job> {
    const body: Record<string, unknown> = {
      input_image: inputImage,
      drop_shadow: dropShadow,
      output_format: outputFormat,
    };
    if (recolor) body["recolor"] = recolor;
    if (dropShadow) {
      body["shadow_opacity"] = shadowOpacity;
      body["shadow_blur"] = shadowBlur;
      body["shadow_dy"] = shadowDy;
      body["shadow_dx"] = shadowDx;
    }
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "background/remove/image/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }
}

export interface BackgroundRemoveParams extends JobOptions {
  /** Public URL of the image to process. */
  inputImage: string;
  /**
   * Hex colour for the new background, e.g. `"#FFFFFF"` or `"F0F0F0"`.
   * When omitted only the transparent cutout is returned.
   */
  recolor?: string;
  /** Add a soft drop shadow beneath the subject before compositing. Requires `recolor`. */
  dropShadow?: boolean;
  /** Shadow darkness (0.0–1.0, default 0.38). */
  shadowOpacity?: number;
  /** Blur radius as a fraction of image width (default 0.018). */
  shadowBlur?: number;
  /** Vertical shadow offset as a fraction of image height (default 0.022). */
  shadowDy?: number;
  /** Horizontal shadow offset as a fraction of image width (default 0.004). */
  shadowDx?: number;
  /** Output format — `"png"` (default, preserves transparency), `"webp"`, or `"jpeg"`. */
  outputFormat?: "png" | "webp" | "jpeg";
}

export interface BrandingLogoParams extends JobOptions {
  /** Public URL of the base image to stamp the logo onto. */
  inputImage: string;
  /** Public URL of your logo (PNG with transparency recommended). */
  logoUrl: string;
  /** Corner placement — `"bottom_right"` (default), `"bottom_left"`, `"top_right"`, `"top_left"`. */
  position?: "bottom_right" | "bottom_left" | "top_right" | "top_left";
  outputFormat?: "webp" | "jpeg" | "png";
}

export interface BrandingTemplateParams extends JobOptions {
  /**
   * Public URL of your model or product photo.
   * The brand palette is extracted from the clothing and accessories automatically.
   */
  inputImage: string;
  /** Describe the background scene, e.g. `"urban rooftop at dusk"`. Default: clean studio. */
  backgroundPrompt?: string;
  /**
   * How the background palette relates to the outfit colours:
   * - `"similar"` — same hue family, harmonious and safe (default)
   * - `"complementary"` — opposite on the colour wheel, classic contrast
   * - `"radical"` — triadic shift with boosted saturation, bold and eye-catching
   */
  paletteMode?: "similar" | "complementary" | "radical";
  /** Short description of the subject to preserve, e.g. `"woman in red dress"`. */
  subjectDescription?: string;
  /** Public URL of your logo (PNG with transparency). Stamped at `position` after generation. */
  logoUrl?: string;
  /** Corner for the logo stamp — `"bottom_right"` (default), `"bottom_left"`, `"top_right"`, `"top_left"`. */
  position?: "bottom_right" | "bottom_left" | "top_right" | "top_left";
  outputFormat?: "webp" | "jpeg" | "png";
  seed?: number;
}

export class BrandingResource {
  constructor(private readonly t: Transport) {}

  /**
   * Stamp your company logo onto an existing image.
   *
   * Downloads `inputImage`, overlays `logoUrl` at the chosen corner at a small pixel size
   * and 50% opacity. Pure image compositing — no GPU required, typically completes in 1–2 s.
   *
   * @example
   * ```typescript
   * const result = await ip.branding.logo({
   *   inputImage: "https://example.com/photo.jpg",
   *   logoUrl: "https://example.com/logo.png",
   *   position: "bottom_right",
   * });
   * console.log(result.url);
   * ```
   */
  async logo({
    inputImage,
    logoUrl,
    position = "bottom_right",
    outputFormat = "webp",
    callbackUrl,
    wait = true,
    ...pollOpts
  }: BrandingLogoParams): Promise<Job> {
    const body: Record<string, unknown> = {
      input_image: inputImage,
      logo_url: logoUrl,
      position,
      output_format: outputFormat,
    };
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "branding/logo/image/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }

  /**
   * Brand Scene Composer — derive a palette from your photo and generate a matching background.
   *
   * Automatically extracts the dominant clothing/accessory colours from `inputImage`,
   * transforms them by `paletteMode`, and drives a background swap.
   * Optionally stamps your logo at a chosen corner.
   *
   * @example
   * ```typescript
   * const result = await ip.branding.template({
   *   inputImage: "https://example.com/model.jpg",
   *   backgroundPrompt: "urban rooftop at dusk",
   *   paletteMode: "complementary",
   *   logoUrl: "https://example.com/logo.png",
   * });
   * console.log(result.url);
   * ```
   */
  async template({
    inputImage,
    backgroundPrompt = "clean professional studio background",
    paletteMode = "similar",
    subjectDescription,
    logoUrl,
    position = "bottom_right",
    outputFormat = "webp",
    seed = -1,
    callbackUrl,
    wait = true,
    ...pollOpts
  }: BrandingTemplateParams): Promise<Job> {
    const body: Record<string, unknown> = {
      input_image: inputImage,
      background_prompt: backgroundPrompt,
      palette_mode: paletteMode,
      position,
      output_format: outputFormat,
      seed,
    };
    if (subjectDescription) body["subject_description"] = subjectDescription;
    if (logoUrl) body["logo_url"] = logoUrl;
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "branding/template/image/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }
}

export interface UpscaleImageParams extends JobOptions {
  /** Public URL of the image to upscale / enhance. */
  inputImage: string;
  /** Upscale factor — `1` (enhance only), `2`, `3`, or `4` (default). */
  scale?: number;
  outputFormat?: "webp" | "jpeg" | "png";
}

export class UpscaleResource {
  constructor(private readonly t: Transport) {}

  /**
   * Enhance and upscale an image to higher resolution.
   *
   * Use `scale: 1` to enhance quality without changing dimensions.
   * Use `scale: 2`, `3`, or `4` to upscale (default: 4).
   */
  async image({
    inputImage,
    scale = 4,
    outputFormat = "webp",
    callbackUrl,
    wait = true,
    ...pollOpts
  }: UpscaleImageParams): Promise<Job> {
    const body: Record<string, unknown> = {
      input_image: inputImage,
      scale,
      output_format: outputFormat,
    };
    if (callbackUrl) body["callback_url"] = callbackUrl;
    const endpoint = "upscale/image/v1";
    return wait ? this.t.submitAndPoll(endpoint, body, pollOpts) : this.t.submit(endpoint, body);
  }
}

export class UploadResource {
  constructor(private readonly t: Transport) {}

  /**
   * Upload an image to storage and receive a permanent URL.
   *
   * The returned `url` can be passed directly to any endpoint that accepts
   * `inputImage`, `personImage`, `clothingImage`, etc.
   *
   * @example
   * ```typescript
   * const upload = await ip.upload.image(fileBlob, { filename: "product.png" });
   * const job = await ip.edit.image({
   *   inputImage: upload.url,
   *   prompt: "...",
   * });
   * ```
   */
  async image(
    file: Blob | File,
    options: { filename?: string } = {},
  ): Promise<UploadResult> {
    const filename = options.filename ?? (file instanceof File ? file.name : "upload.bin");
    return this.t.postFile("/upload/image/v1", file, filename);
  }
}

export class SegmentResource {
  constructor(private readonly t: Transport) {}

  /**
   * Detect clothing and body segments in an image.
   *
   * Returns a coloured preview overlay and the list of detected segment labels.
   * Use the `label` values as `maskSegment` in `ip.edit.image()` to constrain
   * an edit to that region.
   *
   * **Fixed label vocabulary** — always the same strings:
   * `upper-clothes` · `pants` · `skirt` · `dress` · `belt` · `left-shoe` · `right-shoe`
   * · `hat` · `bag` · `scarf` · `hair` · `face` · `left-arm` · `right-arm`
   * · `left-leg` · `right-leg` · `sunglasses`
   *
   * Region aliases also accepted as `maskSegment`:
   * `'clothing'` · `'person'` · `'background'`
   *
   * @example
   * ```typescript
   * const seg = await ip.segment.image("https://example.com/person.jpg");
   * console.log(seg.previewUrl);    // coloured overlay
   * seg.segments.forEach(s => console.log(s.label, s.display));
   * // → "upper-clothes" "Top / Shirt"
   *
   * const job = await ip.edit.image({
   *   inputImage: ["https://.../person.jpg", "https://.../shirt.jpg"],
   *   prompt: "dress the person in the shirt from image 2",
   *   maskSegment: "upper-clothes",
   * });
   * ```
   */
  async image(imageUrl: string): Promise<SegmentResult> {
    const data = await this.t.post("/segment/image/v1", { image_url: imageUrl });
    return {
      previewUrl: String(data["preview_url"]),
      segments: (data["segments"] as Array<{ label: string; display: string }>).map(
        (s): SegmentItem => ({ label: s.label, display: s.display }),
      ),
    };
  }
}
