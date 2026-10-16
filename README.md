# Weather App

A weather app built as a portfolio piece. Search any city, town or village and get its current conditions, the next 24 hours and the days ahead, as a set of separate floating glass objects over a sky that is built from the real weather: its colours follow the type of weather and its particles are the weather itself.

<p>
  <img src="docs/screenshots/desktop-clear.jpg" alt="Nice weather: a deep blue sky with the sun and a few drifting clouds, a large current tile, a long glass search bar, a wide hourly box with a temperature curve and five tall daily tiles" width="100%" />
</p>
<p>
  <img src="docs/screenshots/desktop-dry.jpg" alt="Sunny and dry: a vibrant green sky" width="32%" />
  <img src="docs/screenshots/desktop-rain-night.jpg" alt="Rain at night: a dark slate sky with falling rain" width="32%" />
  <img src="docs/screenshots/mobile-snow.jpg" alt="Snow on a phone" width="14%" />
</p>

## Features

- **Autocomplete place search** with full keyboard support and an accessible combobox. Same-named places are told apart by region and country.
- **An animated intro:** the title zooms in and the byline fades in beneath it before the page glides down to the search bar. Any scroll, click or key press skips it, and it is left out entirely for people who prefer reduced motion.
- **A split interface:** a large current-conditions tile, a long glass bar (search, locate, °C/°F), a wide hourly box with a slowly self-drawing temperature curve and a row of tall daily tiles with horizontal range bars. On phones they stack, and the days become a sideways-scrolling row.
- **Palettes by weather logic, not a lookup table.** Conditions are classified by type and situation, then coloured by rule:
  - nice weather is a blue sky, sunny and dry turns vibrant green, heat is amber, frost is icy;
  - rain, snow, fog, drizzle and thunderstorms each have their own family, with their own variants (light to heavy, freezing, hail);
  - night darkens and cools any palette; **wind greys and dims** it, more in a gale;
  - snowy places get the whitest sky, with falling snow that casts a faint shadow so it shows against the pale sky;
  - the text is always white; the glass tint and opacity are solved per sky so it always passes WCAG AA (snow gets a denser, smoked glass because its sky is nearly white).
- **A particle effect for every kind of weather,** drawn on a canvas: the sun with only the clouds the forecast really has (a cloudless day stays clear), fireflies, rising heat, frost glints, twinkling stars and shooting stars, drifting clouds, fog, drizzle, rain with splashes, downpours, sleet, snow, blizzards, bouncing hail, lightning, wind gusts and tumbling leaves. Rain and snow slant with the real wind direction.
- **Controls that feel good:** springy hover and press, a ripple from the exact point you press, tiles that lean toward the pointer with light following it across the glass, a toggle pill that slides, numbers that roll into place. All of it stops for people who prefer reduced motion.
- **Real time and place:** times are shown in the searched place's own timezone, and the sun or moon glow follows its real sunrise-to-sunset arc.
- **°C / °F toggle**, converted instantly on the client and remembered. **Recent searches** (the newest three as quick pills and the last twenty in a tab that opens, stored only in your browser) and a **"use my location"** button whose position is rounded, used once, and never stored.
- **Every state is designed:** welcome, loading, no results, errors, rate limiting and denied location permission.

## Tech stack

|                          |                                                                                     |
| ------------------------ | ----------------------------------------------------------------------------------- |
| UI                       | React 19, TypeScript (strict), Vite                                                 |
| Styling                  | Tailwind CSS v4, self-hosted Lexend, Lucide icons                                   |
| Visuals                  | Canvas 2D particle engine, CSS clear-glass system with animated palette transitions |
| Data                     | [Open-Meteo](https://open-meteo.com/) forecast and geocoding APIs (no API key)      |
| Validation               | Zod, for every API response and every value read from storage                       |
| Unit and component tests | Vitest, Testing Library, MSW                                                        |
| End-to-end tests         | Playwright, axe-core                                                                |
| Quality                  | oxlint, Prettier                                                                    |

## Getting started

Requires Node.js 20.19 or newer (or 22.12+).

```bash
npm ci
npm run dev        # http://localhost:5173
```

| Script                               | What it does                                                                              |
| ------------------------------------ | ----------------------------------------------------------------------------------------- |
| `npm run dev`                        | Start the dev server                                                                      |
| `npm run build`                      | Type-check and build for production                                                       |
| `npm run preview`                    | Serve the production build locally                                                        |
| `npm run lint` / `npm run typecheck` | oxlint and the TypeScript compiler on their own                                           |
| `npm run format`                     | Format everything with Prettier                                                           |
| `npm run check`                      | Lint, type-check, unit tests and build                                                    |
| `npm test`                           | Unit and component tests                                                                  |
| `npm run test:watch`                 | Unit tests, re-run on every change                                                        |
| `npm run test:coverage`              | Unit tests with a coverage report                                                         |
| `npm run test:e2e`                   | Browser tests against the production build (first run: `npx playwright install chromium`) |
| `npm run test:e2e:live`              | One smoke test against the real Open-Meteo API                                            |
| `npm run audit`                      | Dependency vulnerability audit                                                            |

## How the weather becomes a screen

```
raw conditions ──► classifyWeather() ──► WeatherCase { type, situation, daylight, wind, temperature band }
                                              │
                       ┌──────────────────────┴──────────────────────┐
                 buildPalette()                                particlesFor()
        base colours by type + situation                 one effect per weather type,
        → nightify() → dim() for wind                    plus gusts and leaves in wind
        → solve ink, tint and glass opacity                          │
                       │                                             │
              CSS custom properties                         canvas particle engine
```

Both halves are pure functions of one `WeatherCase`, so the colours and the particles on screen always agree, and both are covered by tests (including a sweep of several thousand weather combinations for text contrast).

## Testing

- **Unit and component tests** cover the classifier, palette solver, particle engine, API layer, hooks, formatting, storage and every component, with the network mocked at the HTTP level.
- **Browser tests** run against the production build in Chromium: search by mouse and keyboard, forecast and error states, units and recents, geolocation granted and denied, responsive layouts from 360px to 1440px, every interaction (ripple, tilt, toggle, press), reduced motion, a check that nine different weathers each paint different particles, and automated accessibility scans (axe) on empty, error, open-dropdown and loaded states across a dozen skies, including the lightest, the darkest and the lowest-contrast.
- A single opt-in smoke test (`npm run test:e2e:live`) runs against the real Open-Meteo API to catch changes in its responses.

## Project structure

```
src/
  api/          HTTP client, geocoding and forecast requests
  components/   Control bar, tiles, search, sky background and particle canvas
  hooks/        Search, weather, geolocation, persistent state, interaction feel
  lib/          Schemas, weather classifier, palette solver, colour maths, formatting, units, storage
  lib/particles/  Particle engine, per-weather plans, seeded random
  test/         Test setup, MSW server, fixtures
e2e/            Playwright specs and helpers
```

## Deployment

Built for [Vercel](https://vercel.com/): import the repository, keep the defaults (build command `npm run build`, output directory `dist`). `vercel.json` carries the response headers.

## Data

Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0). Their free API is for non-commercial use.

## License

Portfolio project. All rights reserved unless a license file says otherwise.
