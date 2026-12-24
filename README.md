# JoyGo 樂遊

JoyGo 樂遊 is a private travel companion PWA for itinerary planning, maps, transit, flights, accommodation, booking documents, saved places and shared expenses.

## Production release

Current release: **v8.0.16**

## Latest release notes

### v8.0.16

Invitation reliability hotfix. The recipient inbox distinguishes server-confirmed results from cache and errors, adds manual retry and reconnect recovery, and supports an exact-document listener for dedicated invite links. Owners/Admins can copy pending invitation links. Existing Firebase Rules, Functions and invite acceptance writes are unchanged.

### v8.0.15

UI polish after v8.0.14 real-device testing. Paid settlement history content now uses the same horizontal inset as the suggested settlement cards, including the cancel-record action. The itinerary Quick Expense context is reorganized into a stable three-level hierarchy: source label plus a lightweight More Details action, a fully readable wrapping itinerary title, and wrapping itinerary metadata. Expense calculations, settlement writes, Quick Expense save logic, Firebase configuration and protected travel UI remain unchanged.

### v8.0.14

Travel usability update based on real-trip use. Fixed settlement recording by aligning new settlement documents with the existing Firestore audit rule, preserved itinerary Detail line breaks / point-form formatting, and added a contextual itinerary → Quick Expense flow. Expanded itinerary cards now expose a subtle receipt accessory in View Mode; it opens the existing Add Expense sheet in a compact prefilled state with amount focused, while “更多資料” reveals the same full form. No Firebase Rules, Functions, Day Bar, Maps, Transit, Booking Documents, Backup or Delete architecture changed.

### v8.0.13

Fixed the Edit Mode entry lifecycle so itinerary media controls are rebuilt immediately after an edit session is created. Items with no existing photos now show 「加入相片」 from the first Edit Mode render instead of waiting for an unrelated Firebase or UI rerender. The patch preserves the active Day, Team filter and scroll position and does not change Firebase access, media storage or Day Bar behaviour.


## Production data boundary

- `trip.json` is a **neutral runtime bootstrap only**. It contains no real Trip and is never rendered as a production Trip.
- Visible production Trips originate from Firebase and may resume from the app’s existing permission-bound local cache; bundled repository JSON is never a production Trip source.
- `examples/demo-trip.example.json` is a fictional Portable Trip JSON template for manual reference or manual import. The app does not auto-load it and the Service Worker does not precache it.
- On production hosts, the historical `?data=...` bootstrap override is disabled. It remains available only on local development hosts (`localhost`, `127.0.0.1`, `file:`).

This keeps the GitHub repository useful as an app / JSON-format reference without publishing or silently rendering any real Trip data.

## Deployment

### GitHub Pages

Publish the `main` branch from the repository root. The app uses relative asset paths and is compatible with a GitHub Pages project path.

### Firebase

Do not redeploy Firebase merely for a normal app-shell release. Deploy Firebase only when `firestore.rules`, `storage.rules`, `firestore.indexes.json`, or `functions/` actually change.

## Release workflow

1. Upload all changed app files.
2. Upload `sw.js` last when updating an existing deployment.
3. Open the production PWA and allow the new Service Worker to activate.
4. Run a short real-device smoke test: launch / refresh, Trip switch, Day Bar, Map, Transit, Documents, Expenses, Backup and offline reopen.

## Product name

- Brand: **JoyGo 樂遊**
- English: **JoyGo**
- Chinese: **樂遊**

## Brand icon

- Primary app icon: refined gold `G + airplane` mark on a clean white full-bleed square.
- Runtime icon files remain under `assets/icon/`; source artwork has no pre-rounded corners.
- `icon-maskable-512.png` uses additional safe-area padding for launcher masking.
- Manifest / entry fallback background is white; Trip-specific appearance and backgrounds remain data-driven and unchanged.
