import { defineConfig } from '@playwright/test'
import base from './playwright.config.ts'

// Runs only the smoke test that talks to the real Open-Meteo API.
export default defineConfig({
  ...base,
  testIgnore: undefined,
  testMatch: /live.spec.ts/,
})
