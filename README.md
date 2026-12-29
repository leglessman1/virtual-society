# Virtual Society

Playable prototype of a 3D first-person multiplayer life-sim. Citizens share one town, walk into civic buildings, work daily duties, buy food, and keep power and water running.

Graphics are low-poly on purpose. The slice is about a living shared town: other players, interiors, needs, and server-owned civic state.

## Install and run

```bash
npm install
npm run dev
```

Then open [http://localhost:5173](http://localhost:5173).

- Vite serves the client on port **5173**
- The websocket town server listens on port **2567**
- `npm run dev` starts both

Two browser tabs can join the same town. Use a different display name in each tab.

### Production-style run

```bash
npm run build
npm start
```

Then open [http://localhost:2567](http://localhost:2567).

## Controls

| Input | Action |
| --- | --- |
| Click canvas | Capture mouse |
| Mouse | Look |
| WASD | Walk |
| E | Interact (job, buy food, home notes) |
| F | Eat one food |
| Esc | Release mouse |

Display name is stored in `localStorage`. There is no account system yet.

## Game-day clock

The HUD clock is accelerated:

- **1 game day = 4 real minutes**
- **1 real second = 6 game minutes**
- Town time starts at Day 1, 08:00

Each game day a citizen must complete at least one civic task. If they do not, shared Power and Water drop when the day rolls over.

## Core loop

1. Join with a display name.
2. Hunger drains over time. Buy food at the **Market** (`Press E to buy food - $10`) and eat with **F**.
3. Hunger at 0 slows movement and shows a HUD warning.
4. Civic tasks pay wages:
   - **Town Hall** — file a civic report / claim job
   - **Power Station** — check generators (restores Power)
   - **Water Works** — inspect pumps (restores Water)
5. Power and Water are server-owned values from 0–100. They decay over time and on missed duties. Low power dims and flickers lights. Low water shows HUD warnings and dries the plaza fountain.

The **Apartment** is enterable and shows a short home ledger.

## Multiplayer

- One shared room
- Other citizens appear as colored capsules with nameplates
- The server owns money, hunger, food, task cooldowns, duty state, Power, and Water
- Position is client-reported and relayed so walking stays responsive in this prototype

## Adding jobs later

Jobs are data in [`shared/jobs.ts`](shared/jobs.ts). Add another object to `JOBS` with a building, prompt, wage, and optional utility effect. Interaction spots are generated from that list.

Buildings live in [`shared/buildings.ts`](shared/buildings.ts).

## Out of scope for this milestone

Hundreds of jobs, database persistence, accounts, mobile controls, fancy art, and combat.
