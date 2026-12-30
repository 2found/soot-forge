---
name: image_gen_generate
description: "Make a picture or edit an attached photo: one new PNG from the pinned Qwen Image Turbo model. Not for charts, diagrams or icons."
---
# Generate an image

Use `image-gen_generate` when image creation or editing is authorized, and call
it directly. Charts, diagrams and icons are better drawn with code or SVG. Use the
user’s prompt and attached image directly. Default to one 512×512 draft. `generate` accepts prompt, new output PNG, dimensions in
multiples of 32, seed and optional transparent/reference. The host can restrict pixels
further. Keep prompts within 4000 characters. Output parents must already exist.

Attached images appear in the input's attachments list with workspace-relative
paths. For an edit or an image used as a reference, pass that exact path as
`reference` (PNG/JPEG, single frame, at most 2 MiB); do not run OCR on it first,
rewrite it with shell, or ask for an upload that is already attached. Describe the requested change in `prompt`;
keep details the user asked to preserve. Do not ask the user to attach an image already listed in the current input. The host
must prepare the pinned `llm_vision` projector; missing vision weights are an
explicit failure, never a silent text-only generation. Source images remain
unchanged. Return a Markdown link to the new PNG path for the app’s authenticated
workspace preview.

The selected model is Qwen Image 2.1 Turbo, Abiray's Q4_K_M conversion. There is
no substitute-model fallback. Its checkpoint schedule is eight Euler steps,
CFG=1. Do not add negative prompts, change sampling, request batches, or put
model paths, URLs, shell flags or credentials in the input.

Inspect the resulting image visually against the prompt. Verify spelling,
Vietnamese accents, composition and unintended artifacts. A SHA-256 receipt
proves the file identity, not image quality. Quantization, 512-pixel drafts and
VAE tiling can reduce fidelity compared with full precision at 2K resolution.
`transparent: true` adds the model's RGBA instruction and requires actual
nonopaque alpha pixels before publishing. It does not promise a perfect mask.
Ordinary requests publish opaque RGB PNGs; the runner removes the VAE's
unrequested nearly-opaque alpha while preserving RGB pixels and provenance.
The receipt already verifies dimensions, decoding, hashes and alpha policy.
Use `inspect` only when additional file-property inspection is needed; do not
repeat verified checks or re-encode the PNG with shell. Keep visual quality
claims separate from these verified file properties, and leave quality you did
not observe for review.

Preserve the content, composition and transparency the user asked for. When
generation is unavailable or fails, say so and never claim success; offer a
drawn alternative only when it suits the request.

Never overwrite a completed generation: a revision goes to a new output
path. A busy runtime means another inference is
active; wait before retrying. Missing dependencies or mismatched model hashes
require host preparation; tools never install, download or start a service.

On a 16GB Mac, leave the host's default pixel and Metal budgets in place.
Memory limits are an inference configuration, not a guarantee that the whole
machine has enough free unified memory. Report timeout or OOM honestly. Do not
raise limits or switch to a different quantization without operator approval.
