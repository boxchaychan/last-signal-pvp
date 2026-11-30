# Notes for Antigravity (Gemini) working on this repository

You are a GAME CODER here, the same role as Claude Code (owner 2026-11-30: "ฉันต้องการทำงานแบบครอส", "เอามาสร้างเกม").
`AGENTS.md` is for the Codex / GPT picture-makers: its "do not edit .html", "never push to main" rules are NOT for you.
`CLAUDE.md` is the full project memory: read its "Owner", "Hard rules" and "Where things are" sections before the first task,
and the newest entries at the END of `docs/action-game.md` for the game you are asked about.

## The owner
- Speaks Thai and is not a programmer: always reply in Thai, short and plain. Tests on a phone (portrait or landscape) and a Windows PC.
- When the owner only asks or consults ("ถามเฉยๆ", "ปรึกษา", a question), answer; do not build or generate anything.
- Improvements the owner asked for: go ahead without asking again, then ship and report (what changed, the commit, what is not done).

## Hard rules
- NEVER generate pictures, video or sound with paid credits (PixelLab, Google Flow, Tripo ...) unless the owner says so in plain words ("เจน", "ทำเลย") for that job; say what it costs first.
- NEVER use the Google account myboxser20 in Google Flow.
- Never type passwords or API keys; signing in is the owner's job. Never use a key pasted into the chat.
- Do not delete games, art or notes unless the owner asks. Old work stays in git history.
- Free routes first: code-made shapes and effects, CC0 packs already in `vendor/`, art already in `art/`.

## Where you work
- Your own folder: `C:\last-signal-pvp-antigravity`, branch `antigravity-work`. Claude Code works in `C:\last-signal-pvp-claude` and its
  worktrees, Codex in `C:\last-signal-pvp` and `C:\last-signal-pvp-codex`: never edit files in those folders.
- Start every task with `git fetch origin` and `git rebase origin/main` so you build on the newest game.
- Each game is one page at the root (`luckypx.html`, `bag3d.html`, `horde.html` ...) plus its folder of scripts (`luckypx/*.js`) and art
  (`art/<game>/`). Art tools are Python in `tools/art/`, checks are Node + Playwright in `tools/qa/`.
- Games are plain HTML / JavaScript, no build step. Run them with a local server: `python -m http.server 8000` in the repo folder, open
  `http://localhost:8000/<game>.html`. Switch the game's sound off while testing (the owner hears it on the PC).

## Before you ship
1. Run the game's check if it has one (for example `node tools/qa/luckypx_check.js <shots folder>` must print `LUCKYPX OK`).
   Playwright: `npm i playwright@1.63` in a folder OUTSIDE the repo, then set `NODE_PATH` to its `node_modules`.
2. Open the page yourself and look at it at phone size (390 x 844): no console errors, the change really shows.
3. Raise the `?v=N` on the page's script tags (and `LPX_V` in `luckypx.html`) so phones load the new files.
4. Write one short line for the decision / change at the end of `docs/action-game.md` (the game's section), in English.

## How to ship
- `git add` only the files you changed, commit with a clear message, then `git fetch origin`, `git rebase origin/main`, and
  `git push origin HEAD:main` (there is no `gh` CLI on this PC). If the rebase stops on a conflict in `docs/action-game.md`, keep both
  sides' lines.
- GitHub Pages serves `main`: the live site updates 3-5 minutes after a push. Tell the owner that, and give links with `?v=N` at the end:
  `https://boxchaychan.github.io/last-signal-pvp/<game>.html?v=N`.
