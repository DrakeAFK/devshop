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

## Play a Studio shift

1. Open [Studio](http://127.0.0.1:5173/#studio) or select it in the sidebar. At Maple Street Bakery, press **Order** with the default quantity of two. Use **Watch run** below the blocks to follow the order. Pause or step through the changes in stock and payment. Playback reads the recorded result without placing another order. Try one box and try an order larger than the stock on hand.
2. Edit the blocks directly. Drag from the palette or tap a plus to insert above a block. Tap a grip and a gap to move a stack. Use **Replay last input** to retry with the original inventory. Practice is free. For projects with two events, use the numbered script tabs above the blocks. Bike rentals need a script for bikes going out and another for bikes coming back. Both share stock.
3. Choose **Plan paid shift**. Compare the forecast as you switch computers or add agent backup. Orange groups exceed machine capacity. **Start paid shift** sends six groups through your code. The automatic clock pauses on the first missed request. Replay it in practice, edit the blocks and use **Publish fix & resume** on Live shift. Earlier mistakes still affect pay.
4. Earn 4★ with no unresolved code errors to deliver the app. Each regular or rush shift pays separately at close. For example, a perfect bakery shift pays $95. A perfect rush pays another $190. Renting six cloud slots costs $54 once at the start, so the two shifts together add $231 to your balance. The rental ends with the shift.
5. Choose **Hosting** after delivery or open **Operations** later. Hand the app to the client, manage a cloud service, or reserve space on a machine you own. Only an active plan earns daily income. You can switch or stop it in Operations. A new delivery leaves the current plan and running code alone until you publish it.
6. In **Library**, name a whole event or a single block with its nested logic. Tap a gap in another compatible script to insert a copy. You can still reuse a whole project, undo the change, or restore a live version.
7. After publishing, choose **Find new work** or **Back to Workspace**. Use **Next event** or **Operations → Advance to midnight** to run your apps. **Jobs → Return visits** shows what prompted each request, the new rules, and how much traffic your host might need to serve.

## Returning clients

- The bakery can ask for a family discount, a packaging fee or a stamp card. If a client starts turning customers away, they may try an order limit. Watch how your changes affect the next day's receipts.
- The rental counter needs bike returns and the supplier needs volume. A successful rush shift can help both clients see a reason to expand. The theater keeps the same software for its screenings. You can still pick up paid shifts there.
- New requests come from live apps. Client handoffs count. **Pass** leaves your agreement intact. **Open update** starts with a copy of the accepted program. You can park it, edit the current version, and resume later.
- Reach 4★ on the new brief to collect the bonus once. The old release keeps running until you choose hosting for the new version. You can hand it back or take over hosting as the client grows.

## Grow the business

- **Market day** doubles base demand every third day. You can take a paid rush shift on any day after delivering that project. It has its own fee, traffic and equipment choices.
- **Workspace** reflects your work computer, servers, paid agents and finished updates. Upgrade the notebook to handle six simultaneous requests. Complete two updates to unlock a 48-slot rack in Market.
- **Operations** shows tomorrow’s capacity and earnings for each app. Take over hosting before a traffic surge, or let the client handle it. Prepare a backup route for scheduled maintenance with spare agent credits. An on-call agent can automate future backups.
- **Run your own inbox** unlocks after bike rentals. Four subscribing shops can ask for staff access reports. Compare your price to the rival offer and keep service reliable to win up to twelve shops. Each extra shop adds traffic. Watch for rising cloud fees and customers leaving after a bad night.

**Controls.** At 1× one real second advances one game minute. Next event jumps to the next scheduled event. Change script values inline. Use the grip to move a stack, plus to insert and Undo to reverse edits. How to play is available inside Studio.

**Saves.** Use one tab per game. Successful commands autosave to IndexedDB with one prior slot. Reloading resumes paused. Settings includes manual save, JSON export/import and a confirmed reset. Export before clearing browser storage or changing browser, hostname or port. Use fictional data in previews.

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
