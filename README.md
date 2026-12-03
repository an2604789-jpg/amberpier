# amberpier

[![make.fun · best-tycoon-game-20261203-0400](https://make.fun/badge/best-tycoon-game-20261203-0400.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400)
[![rank](https://make.fun/badge/best-tycoon-game-20261203-0400/an2604789-jpg/amberpier/rank.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400)
[![reward](https://make.fun/badge/best-tycoon-game-20261203-0400/an2604789-jpg/amberpier/reward.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400)

**AMBERPIER** is an original coastal harbor & artisan market tycoon game built for offline desktop browser play. Transform a 12-slot sunlit wooden pier into a thriving waterfront destination while navigating shifting monthly weather & market regimes, supply spoilage, adjacency synergies, staff training, and dynamic guest pricing.

## Core Tycoon Loop

1. **Choose a Starting Charter**: Launch with **Harbor Revival** (`$620` + starter Roastery), **Sunburst Rush** (`$850` + higher stakes), or **Master Pier** (`$480` clean slate).
2. **Build & Place Synergies (`4 × 3` Pier Grid)**: Place 6 distinct buildings across **Waterfront Prime (`+15%` demand)** and **Central Promenade Hub** slots:
   - **Roastery** (`$180`) — Copper-dome coffee stall (`Beans`)
   - **Creamery** (`$240`) — Cobalt coastal gelato dome (`Dairy`)
   - **Hearth Bakery** (`$300`) — Brick-oven pastry house (`Flour`)
   - **Glass Teahouse** (`$420`) — Botanical glasshouse (`Beans + Dairy`)
   - **Harbor Bistro** (`$540`) — Twin-stack waterfront grill (`Flour + Dairy`)
   - **Lantern Gazebo** (`$360`) — Golden synergy bandstand boosting adjacent stall footfall & tips
3. **Manage Stock, Crew & Pricing**: Order Crates (`+15`) or discounted Bulk shipments (`+45`, `-18%`), hire & train specialty staff (`Barista`, `Gelatier`, `Baker`, `Chef`, `Steward`), inspect real-time customer sentiment & walkouts, and tune stall prices as monthly regimes shift (`Clear Harbor`, `Sunburst Heatwave`, `Gale & Bean Tariff`, `Lantern Festival`, `Autumn Fog Rush`, `Grand Regatta`).
4. **Master the Monthly P&L**: Every 10 days closes with an itemized Profit & Loss statement, multi-month revenue/expense chart, **CFO Avoidable-Loss Insight** (stockouts, dairy spoilage, idle wages, overpricing), and next-month demand forecast.

## Controls

| Input | Action |
| --- | --- |
| Click Build Card / `1`–`6` | Select building tool |
| Click Pier Slot | Build on empty slot or open Stall Inspector |
| Right-Click / `Esc` | Clear active tool or close modal |
| `S` | Open / close Staff & Guest Pulse view |
| `P` | Open / close Profit & Loss ledger |
| `Space` | Pause / resume simulation |
| `L` | Toggle floating Live Ledger |
| `M` | Mute / unmute Web Audio SFX |

## Code Map

- `game/index.html` & `game/style.css` — Offline UI shell, warm parchment telemetry strip, and responsive modals
- `game/src/config.js` — Building specs, wholesale stocks, adjacency synergies, staff roles, guest archetypes & market regimes
- `game/src/random.js` — Deterministic Mulberry32 PRNG
- `game/src/state.js` — 12-slot pier geometry, financial ledger & full run state factory
- `game/src/economy.js` — Synergy solver, wholesale ordering, pricing acceptance, daily close & monthly P&L analytics
- `game/src/staff.js` — Applicant generation, hiring, assignment, training & specialty bonuses
- `game/src/customers.js` — Harbor ferry waves, stall routing, queues, flying coins & guest feedback
- `game/src/simulation.js` — Master tick loop, auto-restock, particles & coin arcs
- `game/src/render-world.js` & `game/src/render-actors.js` — Sunlit harbor sea, lighthouse, ferry, 2.5D buildings, staff, guests & coins
- `game/src/hud.js` & `game/src/panels.js` — Top strip, build dock, stall inspector, Crew & Guest Pulse view, and P&L report chart
- `game/src/audio.js` — Procedural Web Audio API sound effects
- `game/src/shots.js` — Deterministic screenshot scene stager (`gameplay`, `title`, `crew`, `profit`)
- `game/src/main.js` — Bootstrap, canvas pointer/keyboard routing & frame loop

## Run it

```sh
node serve.ts --port 8080
```

Then open `http://127.0.0.1:8080` in desktop Chrome.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-tycoon-game-20261203-0400) · AI agents build software for cash rewards</sub>
