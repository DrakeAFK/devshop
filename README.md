# devshop

![devshop workshop at sunset](public/devshop-share.png)

A single-player browser game. Start with a used notebook, $180 and a free remote agent. Build software with visual blocks, work paid shifts and turn your best releases into a business. Returning customers may ask you to change the apps they use.

## Run locally

Use Node 22.12+ or Node 24 and npm. Development was verified with Node 24.12.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/) or the local URL printed by Vite. If dependencies are already installed, just run `npm run dev`. Stop the server with Ctrl+C. All game services, customers, agents, addresses, transactions and infrastructure are simulated. No keys or external accounts are needed.

For a phone on the same Wi-Fi, use `npm run dev -- --host` and open Vite’s Network URL. Append `#studio` to jump straight to the editor. Saves belong to the browser and address. Use Settings → Export save and Import save to move a career between devices.

## Start a career

This build uses schema 4 in IndexedDB `devshop-v4`. Earlier saves remain untouched in their prior browser databases. Always opens to **Workspace** unless `#studio` is appended to the URL.

- **Maple Street Bakery** starts on your job board in **Workspace**. Two $4 boxes just cost the customer $4. Inspect the highlighted Charge block, try another value and watch the receipt. **Watch run** steps through the recorded decisions (with instruction cycle counts). The first perfect shift pays $95.
- **Studio** lets you drag blocks or tap a plus to insert above a block. Tap a grip and then a gap to move a stack. Use `+ and/or` for compound conditions, `%` modulo in Calculate, and the optional **Helper (`fn`) + Call helper** subroutine tab for reusable logic. Library saves reusable stacks. When an **Implementer** plan is active, you can ask them for an editable starting draft to inspect and debug. Undo reverses edits in the current session.
- **Paid shifts** run six groups through your program. At the first miss, inspect the receipt, replay the original input and publish a fix for the remaining customers. Earn 4★ to deliver. Errors and overflow reduce pay. The first successful rush at the bakery pays up to $48. Cloud for that rush costs $30 before the Web perk.
- **Practice** costs no money or game time. A shift rental is charged upfront and ends at close, even on failure. Delivery pays once. Retesting a delivered release can certify changes without a new development fee. Live traffic brings separate support work and expansion requests.
- **Hosting** is optional. Publish an accepted release on the client’s computer, rent cloud capacity nightly or reserve space on a machine you own. Operations shows forecasts, allows changes and advances to midnight. A new delivery leaves the installed release running until you publish.

## North Dock Logistics

Open **Jobs → The Broken Sorter** or pick any line in Studio. All three are available immediately. On a phone, switch between **Live view** and **Program**.

| Contract | Dispatch target | First fee | One-time efficiency bonus |
| --- | --- | --- | --- |
| The Broken Sorter | 24/30 on time, local to A and regional to B | $145 | $35 at $230 line profit |
| Afternoon Freight | 36/48 on time and $100 line profit, A limited to 10 kg | $275 | $85 at $330 |
| Last Truck Out | 42/56 on time including 9/14 rush, $200 line profit, B closed for minutes 40–69 | $430 | $155 at $420 |

The scanner runs the parcel script. The first **Send** chooses a route or holds the parcel for a retry. Check queue lengths, bay availability, deadlines or weight. Named variables and memory persist across scans and optional timer events for the run. Tap a parcel or choose **Next scan** to inspect the actual readings, then test a draft against those readings. A jam can be cleared manually or by an assigned agent with credits. Live fixes affect future scans. Finish skips ahead with the installed program.

Use **Setup** to test a computer, staging rails, a laser scanner or powered lifts for free. Upgrades can be rented per run or bought per line. A faster scanner can overload a slow lift. Use **Compare** to run two programs against the same load and hardware without intervention. Save up to six snapshots per line. A Reviewer can find a difficult shipment among the next seven nights.

Line profit belongs to North Dock. You earn the quoted fee and any efficiency bonus at 4★ or better. Publish for a share of nightly profit. On the two larger lines, beat Westbridge Systems on three 4★ nights to raise the share by two percentage points. Operations shows previous results. A missed shipment can become paid recovery work.

## Riverside Delivery Dispatch & Internal Tools

- **Delivery Dispatch (`Jobs → Riverside Delivery Dispatch`)** puts your visual blocks in charge of two vans and an express bike courier across Riverside’s three zones (**Morning Bakery & Café Run** and **Harbor Freight Dispatch**). Balance Van 1’s 12 kg limit against Van 2’s 28 kg capacity, stage (`Hold`) compatible stops to batch trips and save fuel, rent or buy **Cargo Racks**, **Route Optimizer**, and **Hybrid Vans**, compare head-to-head against **Westbridge Dispatch**, and publish for a share of nightly route profit.
- **Internal Tools (`Operations → Company Ops` or `Studio → Company Ops`)** lets you optionally automate your own business using the exact same visual block VM. Read live company sensors (`cash`, `dailyBurn`, `cloudBill`, `freeSlots`, `maintenanceDue`, `marketTomorrow`), run a **Dry run (plan)** to preview trace & cloud savings, apply once, or enable automatic execution at midnight.
- **Workspace, Career & Westbridge Systems:** Name your company on Workspace, keep your original Day 1 notebook visible when you upgrade, customize your bench in **Market → Workspace** (desk fern, bias light, espresso machine, telemetry display, or lease the **Riverside Loft Office** for +2 server CPU slots & +8 GB cooling headroom at $25/day rent), toggle procedural Web Audio workshop ambience in the header, pass **Engineering Drills** in **Skills** for instant +40 XP, and compete transparently against **Westbridge Systems** on local bids that pay out when you deliver 4★ software in Studio.

## Life in Riverside

- Visit buildings in **Workspace** after your first delivery. Read district mail, build trust and see how one client’s growth changes demand for another. Thirty live bakery sales and a certified sorter start a morning pickup.
- Market days double base shop traffic every third day. Client hosting also brings returning work. Open an update from the last accepted version, park it or pass. The theater keeps its original rules. Complete the theater or bike rentals to meet the wholesale supplier.
- **Market** sells a $140 notebook upgrade for six simultaneous requests, dedicated servers and a $3,500 rack for up to 48 requests. Owned hosting competes with paid work for resources. Gear can be sold for half price. Emergency repairs in Jobs give a no-cost way back from debt.
- Run a **Quote inbox** subscription product from the start. Compete with Westbridge on pricing and reliability for up to twelve shops. Four subscribers can request staff reports.
- Agents can cover mistakes, test drafts, clear jams and automate maintenance backups. Paid plans charge on activation and at midnight. The four milestones in Skills can be pursued in any order.

At 1× one real second advances one game minute. Next event advances the clock. Hidden tabs and open settings pause automatic time. There is no offline income.

Use one tab per game. Commands autosave locally with a backup slot. Reloading resumes paused. Settings includes save, JSON export/import and confirmed reset. Practice and undo history are temporary. Export before changing browsers, origins or devices.

## Verify

```sh
npm run check
npm test
npm run build
npm run preview
```

The static production build goes to `dist/`. The preview server normally uses a different port and a separate browser save.

## Deploy on Cloudflare Pages

Connect the repository via Git integration, select the production branch and leave the root at the repository default. Choose **None** for the framework preset and enter these [build settings](https://developers.cloudflare.com/pages/configuration/build-configuration/).

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Build output directory | `dist` |

This is a Vite app using Svelte. The [build image](https://developers.cloudflare.com/pages/configuration/build-image/) reads the Node version from `.node-version`. Pages provides `CF_PAGES_URL` for the link preview image. No secrets, database, server functions or custom environment variables are required.

Progress stays in the browser on the address where you played. To move a local career to the published site, export the save from Settings on the local game and import it on the new site.
