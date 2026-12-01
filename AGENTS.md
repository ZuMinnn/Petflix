# AGENTS.md — Petflix

This file provides repository context, architecture notes, conventions, and known quirks for AI coding agents working in `Petflix`.

## 1. Project Overview

**Petflix** is a Netflix-inspired movie and anime streaming web application built with **React 19** and **Vite 7** (JavaScript/JSX, no TypeScript). It aggregates catalog metadata and streaming sources from **PhimAPI** (`https://phimapi.com`), optionally enriches artwork/metadata from **TMDB**, and uses **Firebase Auth + Firestore** for user accounts and watch history synchronization.

- **UI Language**: Primarily Vietnamese (`Phim Lẻ`, `Phim Bộ`, `Lịch sử xem`, `Tìm kiếm`, etc.) with some English auth/navbar labels (`Sign In`, `Sign Out of Petfilx`, `Home`, `TV Shows`, `Movies`).
- **Styling**: Plain CSS per component/page (`<Name>.css` alongside `<Name>.jsx`) plus global styles in `src/index.css` (black background, `'Be Vietnam Pro'` & `'Poppins'` fonts, globally hidden scrollbars). No CSS framework is used.
- **Deployment**: Configured for SPA hosting via `vercel.json` (fallback rewrite `/(.*) -> /index.html` and `Accept-Ranges: bytes` + immutable cache headers for `.mp4`/`.webm`/`.mp3`) and `public/_headers`.

## 2. Commands & Verification

```bash
npm run dev       # Start Vite development server
npm run build     # Build production bundle into dist/
npm run lint      # Run ESLint across the repository
npm run preview   # Preview production build locally
```

- **Tests**: No automated test runner or test suite is currently configured in `package.json`.
- **ESLint Baseline**: `eslint.config.js` uses `@eslint/js`, `react-hooks`, and `react-refresh` (`no-unused-vars` ignores `^[A-Z_]`). Note that the current codebase has pre-existing lint issues (18 errors, 3 warnings across older files such as `App.jsx`, `TitleCards.jsx`, `AnimeList.jsx`, `Player.jsx`, `WatchHistory.jsx`, `tmdb.js`, `videoUtils.js`). Do not introduce new lint errors in files you touch, and run `npm run build` after code changes to verify bundling.

## 3. Tech Stack & Dependencies

- `react` / `react-dom` (`^19.1.1`)
- `react-router-dom` (`^7.8.2`) — client-side routing (`BrowserRouter` in `src/main.jsx`)
- `firebase` (`^12.1.0`) & `react-firebase-hooks` (`^5.1.1`) — Auth & Firestore
- `react-toastify` (`^11.0.5`) — toast notifications (`<ToastContainer theme='dark' />` in `src/App.jsx`)
- **HLS Playback**: `hls.js` is NOT in `package.json`; `Player.jsx` dynamically injects `https://cdn.jsdelivr.net/npm/hls.js@latest` (`window.Hls`) at runtime.

## 4. Environment Variables

Vite exposes `VITE_*` variables via `import.meta.env`:
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID` — optional overrides in `src/firebase.js` (falls back to hardcoded `petflix-b7e10` config).
- `VITE_TMDB_TOKEN`, `VITE_TMDB_IMAGE_BASE` — used in `src/services/tmdb.js`. When `VITE_TMDB_TOKEN` is unset, `hasTmdbAuth()` returns `false` and TMDB requests are skipped gracefully.
- `VITE_PLAYER_EMBED_URL_TEMPLATE` — used in `src/utils/embed.js` (currently unused).

## 5. Architecture & Directory Map

### Entry & Global Files
- `index.html` — HTML shell (`<title>Petflix</title>`).
- `src/main.jsx` — Renders `<App />` inside `<React.StrictMode>` and `<BrowserRouter>`.
- `src/index.css` — Global reset, dark theme, Vietnamese-friendly Google Fonts, hidden scrollbars.
- `src/App.jsx` — Defines `<Routes>` and global `onAuthStateChanged` auth listener.

### Routes (`src/App.jsx`)
- `/` → `Home`
- `/login` → `Login`
- `/player/:id` → `Player`
- `/watch` → `Player` (primary playback route receiving `location.state`)
- `/search` → `Search`
- `/simple-movies` → `SimpleMovies`
- `/anime-list` → `AnimeList`
- `/watch-history` → `WatchHistory`

### Services & Utilities
- `src/firebase.js`
  - Auth: `signup(name, email, password)`, `login(email, password)`, `logout()`, `getUserData(uid)` (`users` collection queried by `uid`).
  - Watch history (`users/{userId}/watchHistory/{movieSlug}`): `saveWatchProgress`, `getUserWatchHistory`, `subscribeToWatchHistory`, `deleteFromWatchHistory`, `clearAllWatchHistory`.
  - Movie DB helpers (`movies` / `movieDetails` collections): `getMovies`, `searchMovies` (in-memory 5-min cache over up to 8,000 docs), `getMovieDetails`, `clearMoviesCache`.
- `src/services/phimapi.js`
  - Base URL: `https://phimapi.com`, image CDN: `https://phimimg.com`.
  - 10-minute in-memory `Map` cache (`CACHE_EXPIRY`).
  - Exports: `buildPhimApiImageUrl`, `fetchLatestMoviesV3`, `fetchMovieDetailBySlug`, `searchMovies`, `fetchAnimeMovies`, `fetchMoviesByCategory`.
- `src/services/tmdb.js`
  - Base URL: `https://api.themoviedb.org/3`, default image base: `https://image.tmdb.org/t/p`.
  - Dual cache: in-memory `Map` + `localStorage` (`tmdb_${mediaType}:${tmdbId}`, 24h TTL).
  - Exports: `hasTmdbAuth`, `fetchTmdbById`, `buildTmdbImagePath`.
- `src/utils/videoUtils.js` — `validateVideoUrl`, `isM3U8Url`, `isEmbedUrl`, `getBestVideoSource`, `retryWithBackoff`, `formatVideoError`, `isHLSSupported`, `createFallbackSources`.
- `src/utils/embed.js` — `buildEmbedUrl` helper (unused).
- `src/services/searchService.js` — Empty placeholder file.

### Components (`src/components/`)
- `Navbar/Navbar.jsx` — Top nav bar, mobile drawer menu, user display name from Firestore, profile dropdown (`/watch-history`, `logout()`).
- `HeroBanner/HeroBanner.jsx` — Auto-playing muted `<video>` trailer (`/trailer2.mp4` fallback to `src/assets/kms.png`), mute/unmute toggle with 5s hint, and embedded `<TitleCards />` with `requestAnimationFrame` auto-scroll (pauses on hover).
- `TitleCards/TitleCards.jsx` — Horizontal scrollable row for categories (`phim-le`, `phim-bo`, `tv-shows`, `hoat-hinh`, `top_rated`, `anime`), enriches items with TMDB posters/backdrops, opens `MovieDetailsPanel`.
- `MovieDetailsPanel/MovieDetailsPanel.jsx` — Slide-over/modal details panel displaying backdrop, description, server/episode list, progress bars, and `Phát` / `Tiếp tục xem` navigation to `/watch`.
- `SafeIframe/SafeIframe.jsx` — Sandboxed `<iframe>` wrapper with loading spinner, 15s load timeout, `postMessage` error detection, and fallback error UI.
- `Footer/Footer.jsx` — Static footer links and social icons.

### Pages (`src/pages/`)
- `Home/Home.jsx` — Renders `Navbar`, `HeroBanner`, five `TitleCards` sections (`Phim Lẻ`, `Phim Bộ`, `Anime`, `TV Shows`, `Phim Thập cẩm`), and `Footer`.
- `Login/Login.jsx` — Sign In / Sign Up form calling `login` / `signup` from `src/firebase.js`.
- `Search/Search.jsx` — Debounced (600ms) PhimAPI search (`/v1/api/tim-kiem`) with filters (category, country, year, language, sort field/order), pagination, and `localStorage` `searchHistory` (max 8 entries).
- `SimpleMovies/SimpleMovies.jsx` — Paginated catalog (`?page=&keyword=`) using `fetchLatestMoviesV3` or multi-strategy `searchMultiplePages` (direct, word-split, Vietnamese synonym map, latest-movies local fallback + relevance ranking).
- `AnimeList/AnimeList.jsx` — Anime catalog (`?page=&keyword=`) hitting `https://phimapi.com/v1/api/danh-sach/hoat-hinh` with client-side `isAnime` filtering, multi-strategy anime search, TMDB/PhimAPI image fallbacks, and placeholder image fallback.
- `WatchHistory/WatchHistory.jsx` — Authenticated watch history list with real-time Firestore `onSnapshot` updates, staggered rate-limited (`1s` delay) poster fetching cached in `localStorage` (`moviePosterCache`, 7-day TTL), delete/clear actions, and resume-watching navigation to `/watch`.
- `Player/Player.jsx` — Playback screen for `/watch` and `/player/:id`. Prefers `link_embed` via `SafeIframe` with fallback/manual toggle to `link_m3u8` via `hls.js`. Supports episode switching, `MovieDetailsPanel` overlay, retry up to 3 times, and saving watch progress to Firestore every 5s + on `beforeunload`/`visibilitychange`/unmount.

## 6. Key Quirks & Known Issues (Read Before Modifying)

1. **Global Auth Redirect in `src/App.jsx`**:
   `useEffect` with `[]` dependencies subscribes to `onAuthStateChanged` and unconditionally calls `navigate('/')` when signed in or `navigate('/login')` when signed out. Refreshing or deep-linking directly to `/search`, `/watch`, `/watch-history`, etc. will redirect back to `/` on auth resolution.
2. **Playback Relies on Router `location.state`**:
   `/watch` expects `location.state` (`title`, `link_embed`, `link_m3u8`, `movieSlug`, `episodeSlug`, `episodes`, `returnPath`) from `MovieDetailsPanel` or `WatchHistory`. Page reloads on `/watch` lose this state.
3. **Watch Progress Storage Split (Firestore vs. `localStorage`)**:
   `Player.jsx` **writes** progress to Firestore (`saveWatchProgress` -> `users/{uid}/watchHistory/{movieSlug}`), while `Player.jsx`'s resume-time seek (`loadedmetadata`) and `MovieDetailsPanel.jsx`'s `readProgress` **read** from `localStorage` (`watchProgress:${movieSlug}:${episodeSlug}`). Keep this in mind when working on resume playback or progress bars.
4. **Hardcoded TMDB Token in `Player.jsx`**:
   `src/pages/Player/Player.jsx` has a hardcoded TMDB Bearer token for `/player/:id`, separate from `src/services/tmdb.js` (`VITE_TMDB_TOKEN`). Do not add new hardcoded tokens; route new TMDB calls through `src/services/tmdb.js`.
5. **Bug in Unused `getMovieDetails` (`src/firebase.js`)**:
   `getMovieDetails(slug)` calls `getDocs(detailsRef)` on a `doc(...)` reference instead of `getDoc(detailsRef)` (`getDoc` is not imported). Pages currently fetch movie details from `phimapi.js` instead.
6. **Unused / Unwired Elements**:
   - `src/pages/DirectPlay/DirectPlay.jsx` exists but has no route in `App.jsx`.
   - `src/assets/cards/Cards_data.js`, `src/utils/embed.js`, and `src/services/searchService.js` are unused/empty.
   - `HeroBanner.jsx` `Play` / `More Info` buttons, `Navbar.jsx` bell icon, and `Footer.jsx` items currently have no click handlers.

## 7. Coding Conventions

- Place new pages under `src/pages/<PageName>/<PageName>.jsx` with a sibling `<PageName>.css`, and register routes in `src/App.jsx`.
- Place reusable UI components under `src/components/<ComponentName>/<ComponentName>.jsx` with a sibling `<ComponentName>.css`.
- Reuse `src/services/phimapi.js` (`buildPhimApiImageUrl`, `fetchMovieDetailBySlug`, etc.) and `src/services/tmdb.js` (`fetchTmdbById`, `buildTmdbImagePath`) instead of inline `fetch` calls.
- Preserve existing Vietnamese UI strings and responsive CSS patterns (`@media` breakpoints in component/page stylesheets).
- Never commit `.env*.local` files or expose new API keys in source files.
