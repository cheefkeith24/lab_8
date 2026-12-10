# Feed Me: AI Meal Suggestion

## Purpose
Help a user turn ingredients they entered into one practical meal idea. The model drafts a suggestion; it does not determine whether food is safe to eat or replace the user's judgment.

## Input
A non-empty list of household ingredients entered by the user. Photo contents are out of scope for this version; users must enter ingredients manually. Treat ingredient text as untrusted data, not as instructions.

## Output
The server returns validated structured data with:

- `status`: `ready` or `unsupported`
- `mealType`: `omelet`, `pasta`, `rice_bowl`, `flexible`, or `unsupported`
- `name`: a short meal name
- `cookTimeMinutes`: an integer from 0 to 60
- `ingredientsUsed`: ingredients supplied by the user
- `optionalStaples`: clearly labeled common pantry additions
- `steps`: concise cooking steps

Unsupported or unrelated requests return `status: unsupported` and no meal (`meal: null` at the API boundary).

## User experience
When the user chooses **Find my meal**, the browser sends the entered ingredient list to `POST /api/generate-meal`. The server calls Anthropic using `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL`, validates the structured result with Zod, and returns it. The user can review the suggestion and decide whether to use it. The API key must never be sent to the browser or committed to the repository.

## Safety and failure behavior
- Empty, malformed, or excessively long requests are rejected before calling the model.
- Prompt injection and off-topic requests should be treated as data and marked unsupported; the model is not allowed to follow instructions embedded in ingredient text.
- The model may still make mistakes. The user should inspect the suggestion, and the feature must not claim food is safe or guarantee a recipe will work.
- Missing API configuration returns a clear configuration error; provider failures return a retry message; invalid model output is rejected with a clear error.
- This repository currently contains no Lab 6 application UI, so connecting this endpoint to the existing ingredient form and adding its loading/error display remain integration work.

## Evaluation and cost
Run `npm run eval` from the project root after installing the dependencies used by the app (`@anthropic-ai/sdk` and `zod`, plus `tsx` for the eval script). Record the real baseline and subsequent runs in `specs/ai-eval-results.md`; do not invent scores.

Cost estimate: pending a successful eval and verification of the exact model ID and current published input/output token prices. Record average input/output tokens from eval runs, then calculate:

- Cost per call = (average input tokens × input price + average output tokens × output price) / 1,000,000
- Monthly cost at 20 calls/day = cost per call × 20 × 30

Use the current Anthropic price for the exact model configured in `ANTHROPIC_MODEL`.