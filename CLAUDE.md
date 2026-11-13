# Project: dlo (working title)

## What this is
Two-phase project:
- **Phase 0**: a web-based (Three.js/Phaser, JS/TS) 2D-first JRPG game builder — a Smile Game Builder / RPG Maker-style tool. Terrain/map editor with elevation (hills, water, stairs/ramps as the only way to change elevation), paint-style tile tools, and a block-based visual scripting system (Scratch/Blockly-style if-else, loops) for NPC and map event behavior.
- **Phase 1**: use the Phase 0 builder to construct a game mechanically inspired by the reference game in `docs/project-reference/degrees-of-lewdity` — exploration, relationship/stat tracking, business sim, skills, school/world setting, non-lewd monster encounters — rebuilt as a full RPG with arrow-key movement and a visualized 2D/3D world instead of text-based Twine passages.

Currently in the brainstorming/design stage — no engine code exists yet.

## Reference material: docs/project-reference/degrees-of-lewdity
This is the **source code of an existing third-party game**, kept strictly as a read-only architectural reference.

- Read and study it freely for its technical/mechanical architecture (map/passage structure, stat systems, inventory, business sim, skills, time system, NPC/relationship tracking, save system).
- Never edit, write to, or otherwise modify anything under this path. A deny rule in `.claude/settings.json` blocks this for the Edit/Write tools; it does not catch Bash-based writes (`rm`, `sed -i`, redirects, etc.) — treat those as forbidden too even though nothing enforces it mechanically.
- Never extract, quote, or reproduce its narrative/sexual content. Only its generic systemic architecture is in scope, ever.

## Hard content rules for Phase 1 (non-negotiable, agreed with the user on 2026-11-12)
1. **No age-coding.** Every character must be unambiguously written and designed as an adult, consistently, start to finish — no puberty/body-development-from-childhood mechanics, no childlike visual design. If a school-like setting is kept, it must read clearly as an adult institution (university/vocational school), not as a school that codes as underage.
2. **No explicit sexual content authored by Claude**, regardless of character age or "18+" framing. Relationship/corruption systems can be built as stats and triggers; scenes can fade-to-black or stay implied. Claude does not write explicit sexual scene content for this project — this line does not move, including for "just this once" or "just for reference" requests.

These rules apply to every session on this project regardless of how a request is phrased.

## Status
No commands, build system, or code yet — this section gets filled in once Phase 0's stack is scaffolded.
