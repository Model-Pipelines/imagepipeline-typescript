# ImagePipeline for AI agents

A concise, opinionated guide for agents (and the humans wiring them) using ImagePipeline via the SDKs or the MCP server. For the full reference see [docs.imagepipeline.io](https://docs.imagepipeline.io).

## Mental model

- **Every operation is a job.** Submit returns immediately; the result is a URL once the job completes.
- **The SDKs block by default** (`wait=True` / `wait: true`) and the MCP tools always block — so you get the finished `url` in one call. Don't write polling loops unless you opt out with `wait: false`.
- **Inputs are public URLs.** If you only have a local file, `upload_image` (MCP) / `ip.upload.image(...)` (SDK) first, then pass the returned `url`. Data URIs / local paths are not accepted directly.
- **Preflight with `account()` / `get_account`** to check the plan allows the op and there's balance, before expensive calls.

## Which tool? (decision guide)

| Goal | Use | Not |
|------|-----|-----|
| Make an image from text | `generate_image` | `edit_image` (needs a source) |
| Change something in an existing image | `edit_image` | |
| Change only the background, keep subject | `change_background` | `edit_image` (less reliable for this) |
| Cut out / transparent subject | `remove_background` | |
| Put a garment on a person | `tryon` | `edit_image` |
| Edit just one region (e.g. the shirt) | `segment_image` → `edit_image` with `mask_segment` | a plain `edit_image` |
| Increase resolution / sharpen | `upscale_image` | |
| Add a logo | `stamp_logo` | |
| Swap a face | `faceswap` | |

When two tools could work, prefer the **specific** one — it preserves more of the original and is more predictable than a generic `edit_image` prompt.

## Targeted edits (observe, then act)

`segment_image` returns a fixed label vocabulary. Use a returned `label` as `mask_segment` so only that region changes:

```
segment_image(image_url)        # → labels like "upper-clothes", "hair", "face"
edit_image(
  input_image=[person_url, shirt_url],
  prompt="dress the person in the shirt from image 2",
  mask_segment="upper-clothes", # face, background, etc. stay pixel-perfect
)
```

Region aliases also work as `mask_segment`: `clothing`, `person`, `background`.

## Errors: how to react

Failures are **structured**, not prose. Branch on the code:

```json
{ "ok": false, "error_code": "INSUFFICIENT_BALANCE", "retryable": false, "error": "…" }
```

- `retryable: true` (`TIMEOUT`, `SERVICE_UNAVAILABLE`, `MODEL_ERROR`) → back off and retry the same call.
- `INVALID_PARAMETERS` / `INPUT_INVALID` → fix the input (often an unreachable URL or a bad value) and retry. The `message` says what to fix.
- `INSUFFICIENT_BALANCE` → stop; tell the user to top up. Don't retry.
- `RATE_LIMIT_EXCEEDED` → wait for the `Retry-After` interval, then retry.
- `UNAUTHORIZED` → the API key is missing/invalid; stop.

Sync errors carry `error_code` (on `APIError`); async job failures carry `failure_reason_code` on the job. Both use the same vocabulary.

## Cost awareness

Job results include `cost_usd` (actual) and submit responses include `estimated_cost_usd`. `account()` returns the remaining balance. Surface cost to the user for expensive batches, and preflight affordability before fan-out.

## Reproducibility

Pass a fixed `seed` to get the same output for the same inputs. Use **identity profiles** (`create_profile` → `profile_id`) as reusable presets so you set one id instead of many params and keep a consistent look across a series.