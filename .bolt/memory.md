# Project memory

## Product intent & audience

- **SellMate AI**: AI-powered assistant for e-commerce sellers (Korean market).
- Core AI features: `discover` (상품발굴), `strategy` (판매전략), `detail-page` (상세페이지), `competitor-strategy`, `competitor-analyze`, `feasibility` (사업성진단).

## Brand personality & voice

- Developer-facing communication in Korean; precise, technical, instruction-following tone.
- Prefers explaining planned changes before applying; conservative with existing code.

## Visual design & UX direction

- Frontend stack: Vite + React (TypeScript).
- No UI/visual decisions inferred from current turn.

## Decisions, constraints & rationale

- **Gemini model config**: Centralized in `server.ts` (line ~27). Model name read from `GEMINI_MODEL` env var with fallback `gemini-3.8-flash`. Previously hardcoded `gemini-4-hydrogen`.
- **API key**: Read exclusively from `GEMINI_API_KEY` server env var; never client-side.
- **AI feature preservation**: 6 existing AI endpoints/prompts unchanged; only model ID sourcing modified.
- **Do-not-touch scope**: Firebase Auth, admin permissions, Firestore rules, revenue calculation logic — explicitly off-limits.
- **Env documentation**: `.env.example` includes `GEMINI_MODEL="gemini-3.8-flash"` with explanatory comment.
- **Build status**: TypeScript type-check passes; production build succeeds (chunk-size warnings only).
- **Workflow constraint**: No deleting existing code or rewriting as a new project.

## Open questions & assumptions

- `gemini-3.8-flash` validity as an actual Gemini API model ID is unverified in this environment; if invalid, swapping via `GEMINI_MODEL` env var requires no code change.
- Assumed all 6 AI features share the single `MODEL_NAME` reference in `server.ts`.