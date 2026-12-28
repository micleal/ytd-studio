# YTD Studio

YTD Studio is a minimal, user-friendly desktop GUI for downloading videos from many sites. It wraps [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [FFmpeg](https://ffmpeg.org/) and ships with a built-in web player, so users can watch what they download without opening an external app.

## What makes YTD Studio special?

People pick YTD Studio because it is simple and it works. Here is a brief list of the things we should not compromise on as we iterate.

### 1. Simple by default

Paste a link, pick a format, download. Every new option, setting, or screen has to earn its place. If a feature needs a manual, it is probably too complicated.

### 2. Performance without compromise

Downloads and playback are the whole product, so the app has to stay light. Watch for progress events flooding IPC, long download lists that are hard to render, CSS animations that spike the GPU, and renderer work that blocks playback. Make sure all changes are considerate of performance impact.

### 3. Proven tools, not reinventions

yt-dlp and FFmpeg already solve the hard problems. We orchestrate them and make them pleasant to use. Do not reimplement what they do.

### 4. Multi-app monorepo

This repo holds several Electron apps (all built with `electron-vite`) that share one set of TypeScript and lint configs. Changes to shared tooling affect every app, so treat them accordingly.

## A note from the maintainer

I like simple systems and software that feels obvious. Do not preserve complexity just because it already exists. Do not introduce machinery because it looks architecturally impressive. Understand the real constraint, then fight for the smallest model that makes the correct behavior unsurprising.

Channel both "measure twice, cut once" and "yagni". Fight scope creep. Try to honor the dev's intent in both a minimal and realistic fashion.

The rest of this document is meant to help you navigate the codebase and make changes effectively. Think of these instructions less as "hard rules", more as "good defaults". The developer's preferences should be able to override anything here.

## Terminology

- **you** = the agent reading this file. **we / us / maintainers** = the people building YTD Studio. **user** = person downloading and watching videos with the app.
- **main / preload / renderer** = the three Electron layers. **window** = a top-level screen in the renderer, under `renderer/src/windows`.

## The four ways to hurt yourself

1. **Killing by pattern.** Never `pkill -f`, `taskkill /IM`, or kill a PID you found by matching a process name or path. The developer may have real yt-dlp and FFmpeg downloads running, plus other dev servers. Kill only a PID you captured at spawn.
2. **Writing to real user data.** The developer's actual download folder and app data are not test fixtures. Reading is fine. Never clean up, overwrite, or move files there. Keep test downloads inside the test output folder (`apps/studio/tests/downloaded`).
3. **Hammering real sites.** Never loop real downloads against third-party sites. It gets the developer's IP rate-limited or blocked. Use one short, public test video and reuse the result.
4. **Unbounded loop scripts.** Cap ad hoc scripts that download, transcode, or replay data in a loop. Media fills disk and RAM fast. Cap item count and run time, and delete large temp files when you are done. After an unexpected kill, make the job smaller before you run it again.

## Hit every app

The most common defect in a monorepo is a change that works in the app you tested and is missing everywhere else. Before calling a change done, walk this list:

- **Apps.** If the change touches shared behavior, check every app that uses it, not just `apps/studio`.
- **Shared logic.** If more than one app needs it, share it instead of copying it. Before fixing logic in one app, search the others for a copy and fix every copy, or replace them with the shared version.
- **Shared config.** Every app's `tsconfig.json`, `tsconfig.node.json`, and `tsconfig.web.json` extend the bases in `tooling/typescript`. Every app's lint config extends `tooling/oxlint`. Do not add per-app overrides for something the shared config should own.
- **Electron layers.** A feature usually spans main, preload, and renderer. The renderer never touches Node directly. It talks to main through IPC exposed by preload, so keep the three in sync.
- **Reverse states.** Every way in needs a way out and a way to see it (pause/resume, cancel/retry, hide/show). A one-way door is a bug.

## Verifying

- Before you hand back, run lint and typecheck for the package you touched. Check its `package.json` for the exact scripts.
- Give user-visible UI changes one integrated pass in the real app: start it, download a short video, play it, and walk the flow as a user would. Check layout, visual hierarchy, and ergonomics, and fix anything rough before handing back.
- Proof of a fix is not automatically a permanent test. Commit a new test only when it protects behavior that is likely to regress.

## Pull requests

- Never make a PR unless the developer explicitly asks you to do so.
- Conventional commit titles, plain language: `fix(studio): player no longer stutters on seek`.
- Body: the problem in a sentence or two, then how you fixed it, then your proof.
- UI changes need before/after images; motion or timing needs a short video. Upload PR evidence to the PR. Never commit PR-only screenshots or assets.
- One request is one PR. Split only when asked.

## Plans and work artifacts

- Do not commit implementation plans, research notes, or agent scratch files. Keep temporary material outside the worktree.
- A merged PR is the implementation record.

## Where code lives

- `apps/studio` - the main YTD Studio Electron app (`electron-vite`).
- `renderer/src/windows` - one file per window. The name always ends with `Window`, e.g. `PlayerWindow.tsx`.
- `tooling/typescript` - shared TypeScript configs: `base.json`, `compiled-package.json`, `react.json`, `nextjs.json` (they use `${configDir}`).
- `tooling/oxlint` - shared Oxlint configs: `base.ts`, `react.ts`, `nextjs.ts`, `vite.ts`.

Paths under `renderer/` are relative to the app root. Adjust them here if the layout changes.

## State management

This codebase uses `effect` for business logic, API calls, services, and `ManagedRuntime`. Use `@effect/atom-react` as the primary bridge between Effect workflows and React UI.

| State type                                 | Tool                               | Rule                                                                                                                                                                                               |
| ------------------------------------------ | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Async data, services, and domain state     | `@effect/atom-react`               | **Default choice.** Anything backed by an `Effect`, `Stream`, `Layer`, or `ManagedRuntime` uses atoms (`runtime.atom`, `runtime.fn`, `Atom.family`), never manual `useEffect` + `runPromise` glue. |
| Shared client and cross-component UI state | `@effect/atom-react`               | Use synchronous `Atom.make` for shared UI state (active filters, selected IDs, sidebar open state) so derived atoms can combine UI state with Effect workflows.                                    |
| Ephemeral local component state            | `useState` / `useReducer`          | Keep strictly local, transient state (text inputs before submit, hover states, local modal toggles) inside the component.                                                                          |
| Static dependency and subtree overrides    | React Context / `RegistryProvider` | Use `RegistryProvider` to scope or override atom runtimes and layers in subtrees or tests. Never use `useContext` for reactive state updates.                                                      |
| Jotai / Zustand                            | Do not use                         | Redundant in an Effect-native stack. Migrate existing stores to `@effect/atom-react` when you touch those modules.                                                                                 |

- **Bind to the client runtime.** Define atoms on the application's shared runtime (`const runtimeAtom = Atom.runtime(AppLive)`) so every Effect service is available without manual `runPromise` calls.
- **Never run effects in `useEffect`.** Do not call `Effect.runPromise` or `runtime.runPromise` inside a `useEffect` to fetch or sync data. Use `runtimeAtom.atom(...)` for queries and `runtimeAtom.fn(...)` for mutations.
- **Handle `Result` exhaustively.** Always match on the `Result` state (`Result.match` or `Result.builder`) and cover `Initial`, `Success`, and `Failure` (typed errors and defects). Do not hand-roll `isLoading` or `error` `useState` flags.
- **Invalidate with `reactivityKeys`.** Tag query atoms with `Atom.withReactivity(["entity"])` and invalidate them from mutation atoms with `reactivityKeys: ["entity"]`. Do not refetch by hand or copy server state into atoms.
- **Keep components thin.** Business logic, retries, timeouts, and error mapping live in Effect pipelines (`Effect.gen`). Components only subscribe (`useAtomValue`, `useAtomSet`, `useAtom`) and render.

## Taste

- Complexity belongs at the adapter boundary (yt-dlp, FFmpeg, the filesystem). Orchestration stays pure, UI stays dumb.
- Components use PascalCase names, e.g. `NativePlayer.tsx`. Keep them atomic: never build a whole window or screen as one big function.
- Use `import type` for type-only imports.
- Use `node:` when importing Node built-ins, e.g. `import fs from "node:fs"`.
- Use Tailwind's canonical classes. Avoid arbitrary values when a utility exists.
- Avoid deprecated code. Use it only when removing it would force a heavy restructuring, and say why in a short comment.
- Inferred types over annotations. `any` is the enemy.
- Default to no comment. Write one only for a constraint, external quirk, or invariant the code can't show (1-4 lines max).
- React effects are only for synchronizing with external systems. Derive in render and act in handlers.
- No continuously repainting animations. They peg the GPU on high-refresh displays.
- If a rule here fights the task in front of you, say so loudly and get a human sign-off before breaking it.
