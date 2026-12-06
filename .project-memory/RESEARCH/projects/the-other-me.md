# The Other Me

## 1. Identity

- VERIFIED — [hussainhht/Past-Future](https://github.com/hussainhht/Past-Future), public, unarchived, `main` at `6de1eb1`. Created 2026-10-19 UTC, last push 2026-10-22 UTC. README credits two human collaborators and reports Reboot CHECKPOINT Game Jam 2026, theme “TWO”. Git additionally records a Claude author.
- VERIFIED — playable three-level prototype with documented solo exploration and two-PC LAN flow. UNVERIFIED — release or public browser demo. GitHub homepage is unset and `gh release list` returned zero releases; the README links local Godot play and describes physical LAN testing as outstanding.

## 2. Purpose

VERIFIED — a Student and his older Professor self explore the same facility 31 years apart. Each has distinct clues and equipment, and actions in the Past can change what the Professor can reach in the Future. `README.md:30–37,106–135`.

## 3. Architecture

VERIFIED — timeline scenes share a session. The host assigns roles and handles authoritative puzzle actions, maintains revisions and broadcasts snapshots. Scene, journal, objectives, audio and UI systems respond to confirmed state. In solo mode, the two views use local role switching. Sources: `project.godot`, `scripts/network/network_manager.gd`, `scripts/puzzles/puzzle_manager.gd`, `docs/technical/ARCHITECTURE.md`.

`architectureGraph`
```json
{"nodes":[{"id":"past","label":"Student and Past scene","layer":"presentation"},{"id":"future","label":"Professor and Future scene","layer":"presentation"},{"id":"enet","label":"ENet host and client","layer":"transport"},{"id":"state","label":"PuzzleManager session and revisions","layer":"domain"},{"id":"rules","label":"Frequency, corridor and reactor rules","layer":"domain"},{"id":"flow","label":"Game flow, journals and objectives","layer":"presentation"}],"edges":[{"from":"past","to":"state","label":"host or local interactions"},{"from":"future","to":"enet","label":"guest interaction intent"},{"from":"enet","to":"state","label":"authoritative sender and action"},{"from":"state","to":"rules","label":"validate and apply transitions"},{"from":"state","to":"enet","label":"snapshots and confirmed revisions"},{"from":"state","to":"flow","label":"progress, devices and scene responses"},{"from":"flow","to":"past","label":"Past view"},{"from":"flow","to":"future","label":"Future view"}]}
```

## 4. Tech stack

VERIFIED — `project.godot:10–27` declares Godot 4.7/GL Compatibility; README and setup specify 4.7.2-stable. GDScript, Jolt Physics, and ENet over UDP 7000 with protocol version 3 in `scripts/network/network_manager.gd:7–8`. Blender/Python tooling is documented for development. Windows PC is the documented target.

## 5. Verified features

- LAN host/guest, protocol check, ready state and role assignment — `scripts/network/network_manager.gd:30–177`. Solo role switching and temporal ghosts recorded at `44644b6`.
- First-contact puzzle with role-scoped radio pickup, live waveform, frequency and amplitude controls — `scripts/puzzles/implementations/frequency_puzzle.gd`, `scripts/gameplay/devices/laboratory_devices.gd`.
- Maintenance Corridor with synchronized equipment lift, power and preservation choices — `docs/design/LEVEL_02.md`, `1154675`, `9234df1`.
- Reactor finale with a 150-second timer, role-specific stations and four outcomes — `scripts/level3/core_rules.gd:5–18,101–179`.
- Notebook/DataPad, tutorial, objectives, cinematics — `scripts/journal/`, `scripts/objectives/`, `scripts/cinematic/`, PRs #4, #5, #7 and #8.

## 6. Contribution analysis

- VERIFIED — redacted `git shortlog -sne --all`: 34 `hussainali7` + 10 alternate-name HHT commits, 25 under the credited collaborator's Git author identity, and 23 `Claude` commits. GitHub links the HHT finish commit `464383a` to `hussainhht`.
- VERIFIED — 9/9 merged PRs under `hussainhht` (#1 asset pipeline, #2 Claude branch, #3 Signal Laboratory environments, #4 level flow, #5 journal, #6 typography, #7 tutorial, #8 objectives, #9 cleanup). Several use `claude/` branches and Claude-authored commits. PR account ownership alone does not establish implementation authorship.
- VERIFIED — HHT-attributed commits include finale integration `f92ccbb` and `18079fa`, gameplay integration tests `f8f302f`, audio event tracking `386530f`, and recording harness `d54d883`. Top text churn in HHT-filtered `git log --numstat` scoped to GDScript, scene, Markdown and project files includes historical `PROJECT_CONTEXT` 7,180, `docs` direct files 7,033, `tests` 5,937, `scripts/level3` 4,633 and `scripts/gameplay` 1,545 added+deleted lines.
- VERIFIED — the README's collaborator is the Git author on device inspection `4f96961`, Maintenance Corridor `1154675`, storage `9234df1`, and ghost/tuning `44644b6`. A canonical public GitHub handle for that author is UNVERIFIED. Claude examples include dialogue `52ad93d`, transitions `a1586cd`, journal `a21e161` and objectives `34e3b37`. `docs/internal/project_context/13_AI_HANDOVER.md` and Codex finale prompt add AI context. Use “co-developed” with team and AI-assisted implementation credit.

## 7. Engineering challenges

- VERIFIED — authoritative peer roles and session IDs keep active puzzle state scoped to the current run. Confirmed revisions drive replicated scene state and prevent replaying completion when a room is recreated. `scripts/network/network_manager.gd:7–8`, `scripts/puzzles/puzzle_manager.gd:171,216–230,298–374`.
- VERIFIED — each character shares world layout while receiving distinct materials, object condition, props and clue availability. `scripts/world/lab_prop.gd:7–8`, `scripts/environment/signal_lab.gd:104–108`.
- VERIFIED — solo ghosts and physical-dial inspection exercise multiplayer-dependent puzzle logic without a second computer. `44644b6`, `scripts/gameplay/devices/laboratory_devices.gd:30–91`.

## 8. Logic to port

VERIFIED — current `scripts/puzzles/implementations/frequency_puzzle.gd:4–76` supersedes an older one-dial description in `docs/design/FREQUENCY_PUZZLE.md`. Inputs are JSON-like action dictionaries with one typed payload key. Output is a confirmed puzzle record/revision and, on solving, a signal.

```text
initial: pastOwns=false, futureOwns=false, frequency=50 MHz, amplitude=35%, locked=false
pickup(role): accept only {"radio_role": role} from that role; set its flag once
tune(role, key, integer): require Past, both radios, and unlocked state
  frequency in 1..999 or amplitude in 1..100, one key per action
  ignore the unchanged dial value; otherwise store it and advance confirmed state
  lock when frequency == 67 and amplitude == 70
solved = pastOwns && futureOwns && locked
on first solved transition: switch receiver/rift to linked presentation
```

- VERIFIED — the Future observes current and target waveforms, while the Past operates dials. `scripts/gameplay/devices/laboratory_devices.gd:36–86`. The finale has 150 s, a 5 s sync window and coil order [2,0,1]. `scripts/level3/core_rules.gd:5–10`.

## 9. Visual identity

VERIFIED — compact diegetic lab interfaces, digital dials and waveform readouts, fixed-angle 3D exploration, scene-intro transitions and a time-shift echo. Oxanium variable (400–700) for menu/HUD/dialogue, DSEG14 and DSEG7 for Past electronic words and numbers. `docs/technical/TYPOGRAPHY_SYSTEM.md:10–39`.

| Token | Past | Future |
|---|---|---|
| Body | #889181 | #557C86 |
| Top | #BBB693 | #90B7BD |
| Frame | #4B5B55 | #304C59 |
| Drawer | #748475 | #496D7B |
| Handle | #D6CFAA | #ADCDD3 |
| Paper | #E3DBB6 | #BECFD0 |
| Screen | #192F36 | #102A36 |
| Signal | #C0DDBB | #80D9E4 |
| Ambient light | #F3E3C4 | #4A6D7C |
| Background | #1A1712 | #0A1418 |
| Key light | #FFE7C2 | #9FB8D0 |
| Interaction accent | #E4BF7F | #86C9D1 |

Sources: `scripts/world/lab_prop.gd:7–8`, `scripts/environment/signal_lab.gd:104–108`, `scripts/ui/interaction_prompt.gd:8–10`.

## 10. Assets

VERIFIED — six repository captures in `assets/the-other-me/manifest.json`: matching Past/Future Signal Laboratory overviews (JPG), frequency dial, Future bridge, reactor core and title screen (PNG). The manifest records source paths, byte counts and reuse terms. No project-wide licence. README credits and asset registries distinguish CC0 KayKit models and separately licensed audio/font assets. System-wide reuse of the depicted scenes remains UNVERIFIED. Sources: `README.md:240–249`, `assets/environment/licenses/THIRD_PARTY_ATTRIBUTION.md`, `docs/technical/AUDIO_ASSET_CREDITS.md`.

## 11. Screenshots

VERIFIED — staged authentic repository captures from a `--filter=blob:none --no-checkout` sparse cache. No public browser target was identified. The research pass used historical scene and LAN evidence. It did not launch a full asset import or game build.

## 12. Metrics claims

| Claim | Source | Status | Evidence |
|---|---|---|---|
| The Other Me / Past-Future, 3D Godot sci-fi puzzle game | CV/task | VERIFIED | `README.md:1–37`, `project.godot`, PR #6 |
| Co-developed | CV/task | VERIFIED | Two human author groups, with AI records. `6de1eb1`, `9234df1`, `a21e161` |
| Two-player co-op | CV/task | VERIFIED in implementation | ENet host/guest and reported loopback tests. Physical LAN and remote play remain UNVERIFIED. |
| Reboot CHECKPOINT Game Jam 2026 | CV/task | VERIFIED as repository credit | `README.md:240–244` and menu credits. No placement or award inferred. |
| Three levels and 150-second finale | README | VERIFIED | `README.md:83–135`, `scripts/level3/core_rules.gd:6` |

## 13. Portfolio demo opportunities

Use a split-view Signal Laboratory vignette with Past operational controls and Future waveform/clue. Let one visitor toggle roles or expose both panes, collect both radios, then tune the 67 MHz/70% pair. Animate the receiver, rift and matching lights from a shared reducer. Stage both source screenshots as fallbacks and use original simplified geometry until reuse rights are clear.

## 14. Lessons and open questions

- VERIFIED — preserving canonical puzzle state across scene loading, checking peer/session identity, and providing solo visibility made an asymmetric co-op game easier to test. `docs/technical/ARCHITECTURE.md`, `docs/development/reports/FREQUENCY_PUZZLE_TEST_RESULTS.md`.
- UNVERIFIED — physical two-machine LAN play, remote play, and cross-platform shipping. The normal corridor-to-finale transition and same-PC split-screen remain documented gaps. `README.md:230–239`, `docs/development/KNOWN_ISSUES_AND_TECHNICAL_DEBT.md`.
