# Session 6B-V1 brief (owner prompt, Dec 5, 2026, saved word for word)

Session 6B-V1: plate visuals + the LIVE finishes in battle. Model: Fable 5.2 · Effort: High. I approve merging this session's PRs into main once all checks pass.

FIRST: if a claude/ branch already holds docs/conquest/audit/SESSION_06BV1_BRIEF.md and Checkpoint 53, this is a restart after a usage limit: continue from that branch's newest commit (on it, or on your own branch made from it), read Checkpoint 53 "Resume here" and go on; never redo finished work. Otherwise: new branch from main; save this prompt word for word to docs/conquest/audit/SESSION_06BV1_BRIEF.md; open Checkpoint 53 with "Resume here" at the top, kept current after every slice. Commit and push every tested slice, and a wip commit at least every 30 minutes.

SCOPE: only A and B below; the rest of row 6B-V waits for 6B-V2 and 6B-V3. Session 8 (Payments, branch claude/payments-certification-store-sd5slv, not released) owns the store, prices, checkout and the PAINTS entries, and has changed css/app.css, js/core.js, js/rules.js, js/ui.js and the town materials in js/meshy3d.js: change no store, price or payment code, and keep your edits out of those files where you can, so its merge stays clean.

RESEARCH first, short (findings in Checkpoint 53): how the best games show armor tiers on a vehicle (World of Tanks Blitz, War Robots, Mech Arena) and what makes an animated premium skin worth buying (Valorant, Apex Legends, Clash Royale tower skins).

A. PLATE VISUALS
- Real plates on the four Hull Plating slots (PLATE in js/rules.js: FRONT, LEFT, RIGHT, TURRET) at the sockets in the model manifest: meta.plateSockets on all 9 chassis (front, left, right; turret left/right about the pivot) and meta.cheeks on all 10 weapons (the Moonbeam included). Shaped to each model's own surface so they look built for it, with materials that match the Meshy tank (5E-2d2's reviewer failed flat-shaded parts beside it). They replace the box slabs of plateKit (js/models3d.js) everywhere a tank is drawn: the garage, Arcade and PvP (js/render3d.js plateB), Conquest (js/conquest/view.js), the login and town tank, the Lunar look and the code-built fallback tank.
- Each tier its mineral's own look, readable at chase distance on phone and computer (PLATE_LOOK): rust Ferrite, black Ilmenite, grey-blue Armalcolite with cyan seams, dark Tranquillityite with red-orange inlays, silver-violet Selenite glass with a fresnel sheen, obsidian Moonheart with a pulsing blue-white core. A full Selenite or Moonheart set reads as a set (the 2D view's set ring). LOW: one draw per part with a static glow, still readable.
- Mounting a plate: a short highlight on the hull as it seats (the sound fx('plate') exists).
- Trim and glow colours can change per plate without new geometry (6B-V2 adds the plate finishes on top).
- Looks only: PLATE's numbers, hitboxes, sizes, sockets (ty, cores, team) and muzzle points unchanged; plates stay inside the tank's silhouette.

B. THE SIX LIVE HAZARD FINISHES IN BATTLE (Checkpoint 42, decision 20)
- Meteor Scorch, Maglev Runner, Arc Charge, Vent Breaker, Dust Devil and Laser Grid LIVE (PAINTS *_live in js/rules.js) animate on the tank in every view, on every chassis and weapon and the Lunar look, matching what each store card shows (embers, a rail light, arcs, steam, a dust swirl, a scan line: css/app.css .pfx-*). HIGH and LOW (LOW lighter, still clearly animated). Keep their data in its own table keyed by fx, not in the PAINTS lines.
- Premium: worth buying, clearly more than the earned static version.
- Fair: never hides, blurs or enlarges the tank's outline; never looks like a hazard warning, a status effect (burn, shield, boost), damage or a team colour; the same for every viewer; the simulation, the server and PvP never read it.
- Still not on sale (only:'soon', no price field). Test them through a test-only path; nothing in production can grant one.

BUDGETS: every tank of a full team match in a Moonheart set and a LIVE finish, HIGH and LOW: draw calls and shader programs within what perf.py, arena-perf.py and weather-perf.py hold. Software-renderer frame numbers are relative only; no optimisation loop. Never lower resolution or visual quality to fit.

WHOLE-SESSION REQUIREMENTS (with EVERY change in this session switched on)
- All pass: every node and bash command and every browser test in the CI workflows; plus perf.py, arena-perf.py, weather-browser.py, weather-perf.py, legendary-browser.py, conquest-session6b.py and the full login-tank-browser.py matrix (CI runs part of it); plus a new plates test (every chassis, weapon and tier on its sockets, LOW one draw per part, nothing moved) and a LIVE test (each animates, none can be bought). No test skipped, deleted or loosened; change a test only where this brief changed its rule, and record it. gear-browser.py fails on main from an old expectation (Checkpoint 45 open item): not this session's. A failing guard or budget: follow Rule 2 in CLAUDE.md; never move a threshold to fit.
- The owner rules in CLAUDE.md (Nov 25, 2026) apply. No live players: no migration code. No economy, price, airdrop-point or payment change.
- One builder at a time. Creative director: decide, and record each choice with its reason in Checkpoint 53. Never stop to ask me anything.
- Phone and computer equal, on the website (the main way to play) and in Telegram. Critic captures: 390x844 (touch) and 1920x1080 (keyboard and mouse), HIGH and LOW, as contact sheets (every tier or finish side by side) plus a chase-camera shot from a real match. Final check once: all five sizes (390x844, 390x700, 320x568, 1366x768, 1920x1080), HIGH and LOW, to docs/session6bv1/final.
- 3 critic rounds, a fresh independent critic each; a 4th only for an item the critic marks clearly below its reference (never more than 4); phone and computer in the same round; later rounds re-capture only what changed. References: the Meshy tank and the researched games. The bar: exceptional, professional, stands out.
- Two fresh, independent, read-only reviewers, PASS/FAIL with evidence on every owner rule here and in CLAUDE.md. 1, looks: plates built for each model, tiers readable, LIVE finishes premium, phone and computer, website and Telegram. 2, nothing else changed: stats, hitboxes, PvP sync, the fairness line in B, budgets, LIVE still unsellable, regressions; reviewer 2 runs on Opus if the agent tool lets you choose. Fix every blocker, then one re-review.
- Never end a turn waiting on CI without a scheduled wake-up.

RELEASE (pre-approved)
dev/bump.sh. Open the draft PR only when the work is ready for review; its body from the checkpoint. When work, reviews and checkpoint are finished, mark it ready and add the auto-release label (the workflow merges and deploys it). Verify the Worker deploy (/pvp/health ok, live version.json = repo) and GitHub Pages. ROADMAP: split row 6B-V into 6B-V1 (this session: RELEASED with PR, merge, build), 6B-V2 (mod/Lab 3D effects; (b) the animated premium battalion liveries, word for word; the plate finishes; the Lab and Shop leftovers from Checkpoint 41) and 6B-V3 (weather incl. rain + sounds; (a) the Conquest terraformed rain, word for word; the Crater Field and Canyon polish), both Fable · High, after 6B-V1. Release record in Checkpoint 53; a docs-only follow-up PR the same way if needed.
Final report: before/after contact sheets, every choice and its reason, PROPOSALS, open items.

Do not stop for context: ignore any rule to stop or hand off at a context level, and let Claude Code compact and keep going. After every compaction, re-read the brief and Checkpoint 53 "Resume here" before the next step; they win over any summary. Then continue through release.
