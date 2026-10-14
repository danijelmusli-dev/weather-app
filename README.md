# Weather Card

A weather app built as a portfolio piece: search any city, town or village, and get its current conditions, the next 24 hours and a 7-day forecast on a frosted-glass card, over a sky that changes with the real weather and the place's local time.

<p>
  <img src="docs/screenshots/desktop-clear-day.png" alt="Weather Card on desktop: clear-day sky, 21° in Zagreb, hourly temperature curve" width="62%" />
  <img src="docs/screenshots/mobile-rain-night.png" alt="Weather Card on a phone: rainy night sky" width="30%" />
</p>

## Features

- **Autocomplete place search** with keyboard support (arrow keys, Enter, Escape) and an accessible combobox. Same-named places are told apart by region and country.
- **Current conditions, next 24 hours and 7 days**, with feels-like, humidity, wind, precipitation, sunrise and sunset, a 24-hour temperature curve and weekly range bars. Times are shown in the searched place's own timezone, not the browser's.
- **°C / °F toggle**, converted instantly on the client and remembered between visits.
- **Recent searches** (the last five, stored only in your browser) and a **"use my location"** button. Your position is rounded, used once, and never stored.
- **A living sky:** 13 sky palettes (condition × day/night). A sun or moon glow follows the real sunrise-to-sunset arc, with CSS-only clouds, rain, snow, fog, stars and a faint storm flash. All motion stops for visitors who prefer reduced motion.
- **Designed states** for empty, loading, no results, errors, rate limiting and denied location permission.
- Responsive from 360px phones to wide desktops, with no horizontal page scroll.

## Tech stack

| | |
|---|---|
| UI | React 19, TypeScript (strict), Vite |
| Styling | Tailwind CSS v4, self-hosted Figtree and Bricolage Grotesque |
| Data | [Open-Meteo](https://open-meteo.com/) forecast and geocoding APIs (no API key) |
| Validation | Zod, for every API response and every value read from storage |
| Unit and component tests | Vitest, Testing Library, MSW |
| End-to-end tests | Playwright, axe-core |
| Quality | oxlint, Prettier |

## Getting started

Requires Node.js 20.19 or newer (or 22.12+).

```bash
npm ci
npm run dev        # http://localhost:5173
```

| Script | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Serve the production build locally |
| `npm run check` | Lint, type-check, unit tests and build |
| `npm test` | Unit and component tests |
| `npm run test:coverage` | Unit tests with a coverage report |
| `npm run test:e2e` | Browser tests against the production build (first run: `npx playwright install chromium`) |
| `npm run test:e2e:live` | One smoke test against the real Open-Meteo API |
| `npm run audit` | Dependency vulnerability audit |

## Testing

- **Unit and component tests** cover the API layer, hooks, formatting, storage and every component, with the network mocked at the HTTP level. Coverage of the API, library and hook code is above 98%.
- **Browser tests** run against the production build in Chromium: search by mouse and keyboard, forecast and error states, units and recents persistence, geolocation granted and denied, responsive layouts from 360px to 1440px, motion and reduced-motion, and automated accessibility scans (axe) over the loaded app on the lightest and lowest-contrast skies.
- Text contrast is verified mechanically: white text on the glass must reach WCAG AA on all 13 skies in the worst case.
- A single opt-in smoke test (`npm run test:e2e:live`) runs against the real Open-Meteo API to catch changes in their responses.

## Project structure

```
src/
  api/          HTTP client, geocoding and forecast requests
  components/   Search, forecast cards, controls, sky background
  hooks/        Search, weather, geolocation, persistent state
  lib/          Schemas, sky palettes, formatting, units, storage, chart helpers
  test/         Test setup, MSW server, fixtures
e2e/            Playwright specs and helpers
```

## Deployment

Built for [Vercel](https://vercel.com/): import the repository, keep the defaults (build command `npm run build`, output directory `dist`). `vercel.json` carries the response headers.

## Data

Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0). Their free API is for non-commercial use.

## License

Portfolio project. All rights reserved unless a license file says otherwise.
