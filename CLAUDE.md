# KindredCare Web

Vite + React + TypeScript single-page app. Talks to the `kindredcare-api` Symfony backend
over REST with a session cookie. Tablet-first, because caregivers are mostly on tablets.
Light theme only for release 1.

This repo is the frontend only. The API is a separate repository and its internals are not
this repo's concern.

## Project context

@../kindredcare-docs/PROJECT_BRIEF.md
@../kindredcare-docs/DECISIONS.md
@../kindredcare-docs/ENGINEERING_RULES.md
@../kindredcare-docs/CURRENT_STATE.md

Those paths resolve outside this repo, so Claude Code asks once per project to approve
external imports. Approve it. If they do not appear under **Memory files** in
`/context all`, the three repos are not siblings on disk and you are working without the
project's decisions: fix the layout before writing code.

## The API contract

The contract is the **OpenAPI spec generated from the API code**, not a hand-written
document. Do not invent an endpoint, a field, or an error shape that is not in it. If the
UI needs something the spec does not provide, that is a backend change and a stop
condition, not something to mock and move past.

Spec location: TO BE FILLED IN once the generation step lands in the API repo.

Until that line is filled in, do not guess at endpoints. Ask.

## Commands

```bash
npm run dev          # http://localhost:5173
npm run build
npm run lint         # ESLint
npm test             # Vitest
npx tsc --noEmit     # typecheck
```

The API runs separately at http://127.0.0.1:8000 via `symfony server:start -d` in the API
repo, with Postgres in Docker Compose. The frontend does not start or manage either.

## Hard rules

1. **No real resident data.** Not in a fixture, a test, a mock, a comment, or an example.
   Obviously synthetic values only.
2. **Never log resident data.** No `console.log` of a resident, a shift note, or any
   object that might contain one, in any branch including error handlers and dev-only
   paths. Keep health details out of error messages too.
3. **Never persist resident data in the browser.** Not `localStorage`, not
   `sessionStorage`, not IndexedDB, not a URL or query string. Memory only, cleared on
   sign-out.
4. **Every request sends `credentials: 'include'`.** Session-cookie auth, no tokens, no
   `Authorization` header.
5. **Two roles only: `caregiver` and `administrator`.** Do not invent roles or build a
   permission matrix. The UI hides what a role may not see; the API enforces it. Hiding is
   not security, and both have to exist.
6. **No theme switcher and no dark mode.** Light only for release 1.

## Design direction

Calm and warm. There is no brand yet, so avoid committing to a logo-dependent layout or a
component library that imposes its own visual identity.

Caregivers are on tablets, often standing, often mid-task, sometimes with one hand:

- Generous touch targets. Assume a thumb, not a cursor.
- High contrast. The reading environment is variable light, not an office.
- Short task paths. Recording a shift note should take very few taps.
- No decorative motion. Nothing that makes a caregiver wait.
- Readable at arm's length. Err larger on type.

Accessibility is a requirement, not a polish pass. Keep `eslint-plugin-jsx-a11y` passing.

## Layout

```
src/
  api/          one module per resource, types mirroring the OpenAPI spec
  components/   shared presentational components
  features/
    auth/
    residents/
    shiftNotes/
  hooks/
  types/
```

Features do not import each other. Shared code goes in `components/`, `hooks/` or `api/`.
This mirrors the module boundaries Deptrac enforces in the API. Enforce it here with
`no-restricted-imports` in the ESLint config rather than by convention.

## Auth and CORS

In development the SPA is on `:5173` and the API on `:8000`, so it is cross-origin and a
session cookie needs all four of these at once:

| Requirement | Where it lives |
| --- | --- |
| `credentials: 'include'` on every request | here |
| `Access-Control-Allow-Credentials: true` | API, nelmio_cors |
| exact origin, never `*` | API, `CORS_ALLOW_ORIGIN` |
| cookie not `Secure` over plain http locally | API, `cookie_secure: auto` |

Get one wrong and sign-in appears to succeed while every later request returns 401. Check
these four first whenever auth misbehaves locally.

**Production is an open question.** Whether the frontend is served from the same site as
the API or a different domain is undecided, and it changes the `SameSite` setting and
whether CORS is needed at all. Do not hard-code an assumption either way: keep the API
base URL in an environment variable.

## Stop and ask before

- Needing an endpoint, field, or error shape that is not in the OpenAPI spec
- Adding a state management library
- Adding a component library that carries a visual identity
- Anything that would persist resident data in the browser
- Anything that implies a third role, or a native mobile app
- Adding a dependency not already named here
