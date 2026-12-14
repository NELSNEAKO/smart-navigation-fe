# Smart Campus Navigator: Frontend (smart-navigation-fe)

Capstone project: a mobile-first web app (PWA) for navigating the TCC campus (about 2 ha, 7 buildings plus the Home Management buildings across the road). Visitors scan a QR code, see their location on a campus map, search a building or room, and follow the shortest walking route. Only admins log in.

This repo is the **Vue frontend only**. The Express + Prisma API lives in the sibling repo `smart-navigation-be` (hosted on Render).

Budget is zero: free tiers only, no paid map API. The only AI feature is the optional campus guide chat (Groq free tier, via the backend); the app must work fully without it. Routing is a plain shortest-path algorithm (Dijkstra) that runs in the browser.

## Stack
- Vue 3 (Vite, `<script setup>`), Tailwind CSS v4 (`@tailwindcss/vite`), Vue Router, Pinia, Leaflet, `vite-plugin-pwa`
- Hosted on **Vercel** (free). JavaScript ES modules, no TypeScript unless asked.

## How the frontend reaches the API
Live: frontend https://smart-navigation-fe-tau.vercel.app · backend https://smart-navigation-be.onrender.com
- All calls go to `API_BASE` in `src/lib/api.js`: relative `/api` by default.
- **`npm run dev`:** Vite proxies `/api` to your local backend, `http://localhost:3001` (run `npm run dev` in `smart-navigation-be`).
- **`npm run dev:live`:** Vite proxies `/api` to the deployed Render backend (address in `vite.config.js`; no env files are committed). Use it to test the frontend on your PC against live data.
- **On Vercel:** `vercel.json` rewrites `/api/:path*` to the Render service. Same origin for the browser, so no CORS.
- `VITE_API_URL` (optional, see `.env.example`) makes the browser call a backend directly; that backend then needs `CORS_ORIGIN`.
- **`/status` page:** checks frontend → backend → database on any environment and shows the reason if one link fails.
- Render's free tier sleeps when idle, so the first request can take ~30-60 s. Show a clear loading state; the service worker caches `/api/map` so the app also works offline and for returning visitors.

## Layout
```
src/
  main.js, App.vue, router.js, index.css (only `@import "tailwindcss"`)
  views/            HomeView, PlaceView, MapView, RouteView, ArrivedView, StatusView (/search redirects to /)
  views/admin/      LoginView, BuildingsView, NodesView, EventsView, ReportsView
  components/       MapCanvas, SearchBar, RouteSteps, BuildingCard
  components/admin/ AdminLayout, LocationPicker, FloorsEditor
  stores/           map.js (campus data, start location, search, routing), auth.js (JWT)
  lib/              api.js, dijkstra.js, geo.js (haversine; same file as the backend's lib/geo.js)
public/tcc-logo.png, tcc-logo-print.png, favicon-32.png, icons/ (PWA icons)
vercel.json         /api rewrite to Render + SPA fallback
```

## Commands
- `npm run dev`: Vite dev server against the local backend (localhost:3001)
- `npm run dev:live`: Vite dev server against the Render backend
- `npm run build` / `npm run preview` / `npm run preview:live`

## Visitor screens
- `/` **HomeView**: "Where do you want to go?" search (inline results), Browse by category (only categories that have buildings), Popular places (`GET /api/popular`, falls back to all buildings), events, link to the map.
- `/place/:buildingId` **PlaceView**: destination card (category, description, searched room highlighted, walk time/distance, floors and rooms) with **Start navigation** (→ `/route/:id?go=1`).
- `/map` **MapView**: the full campus map (secondary). `/route/:id` route preview (Leaflet), `/arrived/:id`.
- **Live navigation** (`components/nav/LiveNavigation.vue`, lazy-loaded from RouteView because MapLibre is ~290 KB gz): full-screen MapLibre GL map with OpenFreeMap styles (`liberty` by day, `dark` 18:00–06:00, no API key), tilted 55° and rotated to the walking direction; blue arrow + facing cone; maneuver banner with turn icon, distance, "Then …"; "just ahead" under 15 m; bottom bar with minutes · metres · arrival time; compass (heading-up / north-up), re-center, voice (Web Speech API, off by default, remembered in localStorage); reroute after 2 good readings > 20 m off the route; precise arrival rule from the store; Simulate walk for demos.
  - Turn-by-turn engine: `lib/maneuvers.js` (`buildManeuvers`, `snapToRoute`, `pointAlong`); route points carry `label` so named points become landmarks ("Turn left at Canteen corner").
  - Heading: `composables/useHeading.js` (compass via deviceorientation / iOS `webkitCompassHeading`; `askCompassPermission()` must be called inside the Start tap on iPhone). While walking, GPS `heading` (speed > 0.7 m/s) wins; otherwise compass; otherwise route direction.
  - Store: `routeFrom(point, buildingId)` reroutes from any position; `gps` also has `heading` and `speed`.
  - MapLibre sets `position: relative` on its container, so the map div must fill a positioned wrapper.
  - Dev hooks: `window.__navDebug.gps(lat, lng, acc, heading, speed)`, `window.__navMap`.
- **Photos:** `lib/photos.js` (`shrinkImage` → 1280 px JPEG in the browser, `photosOf` / `coverOf` for display; old `photoUrl` links still show). Admin: `components/admin/PhotosEditor.vue` (v-model photo ids; camera or gallery, remove, Cover) in the building Details tab, on each floor (camera button in the Floors tab: floor plan, hallway) and in the room forms (rooms also have **description** and notes = "How to find it"). Visitor: `components/PhotoGallery.vue` (swipe, dots, full-screen viewer) on PlaceView (building at the top, floor photos inside each floor), and `components/RoomSheet.vue` (tap a room: photos, description, how to find it). The service worker keeps `/api/photos/*` (CacheFirst).
- Home "Popular places" uses `components/CardSlider.vue` (swipe, mouse drag, arrows from `sm`, dots per slide position).
- Categories: `src/lib/categories.js` (ids match the backend list); search also matches category names.

## Campus area
- Admin → **Campus** (`views/admin/CampusView.vue`): centre (paste coordinates or a Google Maps link, tap the map, drag the pin, or phone GPS) + radius slider, live preview, warning for buildings/points outside. Saved via `PUT /api/campus`; the store exposes it as `campus`.
- Every map is limited to that circle: it fits to it and locks pan/zoom (MapLibre `maxBounds` in navigation). There is **no cover/overlay** over the map: with a campus area the maps show the drawn campus map; only Admin → Campus (street map) draws a thin dashed outline (pane `campusMask`) so the admin sees the radius. Helpers in `lib/campusArea.js`. With no campus area set, maps fall back to fitting the buildings.
- MapCanvas moves to the campus first, then locks (`setMaxBounds` before the map is positioned/sized drags the view off-centre).

## Drawn campus map (no street tiles)
- Once a campus area is set, every map shows the **drawn campus** (mockup style): the whole background is campus green (no circle; the view is locked to the campus area), building shapes with names, white walkways (from paths), roads with a dashed centre, zebra crossings, areas. Colours/helpers: `lib/campusStyle.js`. Street tiles only before a campus area exists, and on Admin → Campus (`basemap="street"`) to find the campus.
- `MapCanvas` panes: `campusBase` (z 250: land, areas, roads, walkways, crossings), overlay (buildings, routes), `campusLabels` (z 450). Ground widths are in metres and redrawn on zoom. Quarter-step zoom so the campus fills the screen.
- Admin → **Map** (`views/admin/CampusMapView.vue`) has a **Street map guide** toggle (on by default, remembered): `MapCanvas basemap="guide"` draws the campus on top of OpenStreetMap for tracing; shapes are drawn see-through. Visitors never see it.
- Admin → **Map**: Leaflet-Geoman (MIT, pinned 2.20.6) to draw buildings (rectangle = two opposite corners, or corner-by-corner shape), roads, crossings, areas; select to edit corners / move / rotate; new building shapes become a new building or are assigned to an existing one. Geoman is a classic script: import `lib/leafletGlobal.js` before it so maps get `map.pm`.
- Live navigation uses `lib/campusMapStyle.js` (a MapLibre style built from the same data: flat buildings, no street tiles; glyphs from OpenFreeMap fonts) when a campus area exists.

## Brand (Talisay City College)
- Theme from the TCC logo: tokens in `src/index.css` (primary = logo blue scale, `accent` = logo gold, success = laurel green, `navy`), documented in DESIGN.md; JS-only colours (maps, canvas, print) come from `src/lib/brand.js`. App name on screen: **TCC Campus Navigator**.
- Logo files in `public/`: `tcc-logo.png` (headers), `tcc-logo-print.png` (poster/banner), `icons/*` + `favicon-32.png` (PWA, tab). The banner (`bannerPng(data, width, logo)`) and the A4 print poster include the logo.

## UX rules (app-ux-design skill)
- Visitor and admin screens use only the DESIGN.md tokens and AppIcon (no raw Tailwind colours, no text arrows/emoji as icons). Exceptions on purpose: the live navigation overlay (dark/green, Google-Maps style) and the full-screen photo viewer (black).
- Pages that need campus data show `components/LoadState.vue` instead of an endless "Loading…": loading (explains the Render wake-up after 5 s), error (plain words + Try again), not found (+ Search campus).
- Bottom sheets use `composables/useDialogFocus.js`: focus moves in on open, Tab stays inside, Esc closes, focus returns to the opener.
- Animations that only decorate use `motion-safe:` / `motion-reduce:`.
- Every Start navigation (PlaceView, RouteView, MapView card) goes through `map.askLocation()`.
- **Search:** rooms are grouped under Places / Rooms with floor + building; everyday words match room types (`ROOM_WORDS` in the store: "CR", "comfort room", "lab"…).
- **Recent:** `lib/recent.js` keeps the last 5 opened places/rooms in localStorage (this phone only), recorded on PlaceView; shown on Home with Clear.
- **Arrival:** with a target room, the top card shows the room, floor, How to find it, description and photos (room photos, else the floor's).
- **Hidden buildings:** `building.hidden` (admin: Show to visitors switch; Overview card hides all "Building N" in one go). Store `places` = visible buildings, used for search, categories, popular, recent and "you're near". `MapCanvas visitor` draws hidden ones as plain outlines (no label, not tappable); the navigation style skips their labels. Health checks ignore hidden buildings.
- **Feedback / reviews:** `components/FeedbackSheet.vue` (App.vue; open with `openFeedback(rating?)` from `lib/feedback-sheet.js`): stars (`components/StarRating.vue`, radiogroup with arrow keys), optional name, comment 3–1000, honeypot `website`; says approved reviews may be shown. Home: "What visitors say" (approved, `GET /api/feedback/public`, in CardSlider) + Leave feedback; Arrival: "How was finding your way?" stars open the sheet preset. Sent state remembered in localStorage (`campusnav.feedbackSent`). Admin **Feedback** (`views/admin/FeedbackView.vue`, sidebar + phone top-bar icon with unread badge from `lib/feedback-admin.js`): average, distribution, filters All/New/On home screen/1–2 stars (`?filter=`), Show on home screen / Remove, Delete with confirm; opening marks all seen.
- **Campus guide (AI):** `components/AssistantSheet.vue` (App.vue; `openAssistant(question?)` / `assistant` state in `lib/assistant-sheet.js`). Home shows "Ask the campus guide" under the search only when `GET /api/assistant` says `enabled` (backend has `GROQ_API_KEY`). Chat in memory only (last 10 turns sent), suggestion chips, slow-server note after 5 s, errors with Try again. A reply with `place` shows a card: **Start navigation** (same `askLocation()` flow as PlaceView) and Details (→ PlaceView). The AI only picks the place; routing stays Dijkstra.
- **Offline:** `components/OfflineBanner.vue` (App.vue) shows a top pill while offline (visitor: saved map; admin: changes won't save) and "Back online" + data refresh on reconnect.

## Key behaviour
- The client loads `GET /api/map` once. Search (text match), nearest building and Dijkstra all run in the browser.
- Map: Leaflet + OpenStreetMap tiles, locked to the campus (`maxBounds` from the data, limited zoom). Plan to use a campus image overlay later.
- **Location permission flow** (`components/LocationSheet.vue`, mounted once in App.vue): visitor pages call `map.initLocation()`, which follows GPS only if the site already has permission (Permissions API), so there is no pop-up on page load. **Start navigation** (PlaceView and RouteView) awaits `map.askLocation()` → `gps` | `start` (QR/tapped start already set) | `pick` (→ `/route/:id?pick=1`, tap your start) | `cancel`. The sheet explains why, then `requestFix()` shows the browser pop-up; outcomes: blocked (code 1), phone location off (code 2, retries every 4 s and when the tab becomes visible again), no signal (code 3), or off campus (>1 km). Steps are tailored for iPhone / Android / computer. `askCompassPermission()` is called before the await (iPhone needs it inside the tap). StartStatus shows a **Turn on** / **Fix** button that opens the same sheet.
- Start location: GPS dot (or a point tapped on the map). QR start points (`?from=<node code>`) still work underneath but their admin UI is hidden by `SHOW_QR_START_POINTS = false` in `src/lib/features.js` (the campus QR only opens the site). Health checks call a building reachable when its entrance is on the **main walkway network** (largest connected group), not via QR points.
- GPS gives the building only. Floors and rooms are text the admin types in. Never claim indoor positioning.
- Admin "Use my current location" uses `navigator.geolocation`, plus a draggable pin to fine-tune.
- Auth: JWT from `POST /api/auth/login` kept in the Pinia store and localStorage; a router guard sends `/admin/*` to `/admin/login` without a valid token. Visitors are anonymous; never add user accounts.

## Admin UI
- Follow `DESIGN.md`. Colours, font and other tokens live in `src/index.css` (`@theme`); use token classes (`bg-primary-600`, `text-ink-muted`, `border-line`), never raw hex.
- Shared pieces in `src/components/ui/`: `AppIcon` (Lucide-style icons, no emoji), `UiButton`, `UiField`, `UiDrawer` (forms open in a drawer), `UiBadge`, `UiEmpty`, `PageHeader`, `UiFeedbackHost`.
- Feedback via `src/lib/feedback.js`: `toast()` / `toast.error()` and `await confirmAction({ title, message })`. Never `alert`/`confirm`.
- `src/lib/campusHealth.js` finds data problems (no entrance, unreachable, misplaced pin) for the Overview page and the building status badges.
- Layout: sidebar on desktop (≥1024px), top bar + bottom tabs on phones.
- Building drawer tabs: Details · **Entrances** (`components/admin/EntrancesEditor.vue`: place door points just outside the door by tapping the map or with averaged GPS; new doors auto-join the nearest walkway point within 60 m; list shows "On the walkway" / "Not connected" with a Join button) · Floors. Overview's "Add entrance" deep-links to `/admin/buildings?edit=<id>&tab=entrances`.
- **Settings** (`views/admin/SettingsView.vue`, sidebar; gear in the phone top bar): the campus **QR code** (`qrcode` npm, MIT, generated in the browser). It only opens the visitor website; location comes from GPS. Link defaults to this site (the live Vercel URL when run on localhost; localhost links are rejected), poster title/subtitle/footer, live A4 preview, **Print poster** (new window, A4), downloads. Print quality lives in `lib/qrPoster.js`: error correction **H**, pure black on white, 4-module quiet zone, modules drawn on whole pixels. Downloads: **Banner** PNG at any tall print size (`lib/rollupBanner.js`: the user's TCC roll-up layout in an 800-wide design space; `rollupPng(data, { width, height }, logo)` adapts: the top artwork stretches with the height, the message and QR band keep their size unless the banner is too short (then shrink), QR band anchored to the bottom. Size picker: `BANNER_PRESETS` (36×72 in default, 80×200 cm, 85×200 cm, 24×48 in, 24×36 in) or Custom w × h in in/cm, 72/100/150 dpi; `bannerPixels` caps at 40 MP and lowers dpi with a note; `bannerSizeProblem` allows height 1.2–4 × width; saved in `campusnav.qr.size`; live preview in the chosen shape). **PDF** button: `lib/bannerPdf.js` (pdf-lib, MIT, lazy-loaded) puts the same PNG on one page of the exact print size (72 pt/in; PDF limit 200 in per side, `pdfSizeProblem`), **Banner 2×3 ft** PNG (3600×5400 = 2×3 ft at 150 dpi; falls back to 2400 px where the canvas limit is lower), QR-only **SVG** (crispEdges) and PNG 6000 px / 1200 px, plus the A4 print poster. Text is remembered per device (localStorage `campusnav.qr`).
- Paths editor (`views/admin/NodesView.vue`): Select / Point / Draw / Connect / **Delete** modes (Delete: tap paths and points to mark them red, then one `POST /api/paths/delete`; Undo recreates them; key X), **Record walk** (GPS track → `simplify` + `enforceSpacing` + `snapToNetwork` in `lib/pathTools.js` → one `POST /api/paths`), averaged **Add point here** (`sampleGps` in `lib/gps.js`), auto-join to points within 6 m / 14 px, and an in-memory **Undo** (Ctrl+Z). Deletes update the map locally right away and refresh from the server in the background (`dropLocally`). In dev, `window.__pathsDebug.feed(lat, lng, accuracy)` feeds fake GPS readings to the recorder.

## Conventions
- Mobile-first UI (design for a 390px width first). Tailwind utility classes; avoid custom CSS files.
- Keep components small. Put API calls in `src/lib/api.js`, not inside components.
