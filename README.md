# Surya-Chandra — Panchanga Observatory

An interactive, visual Hindu luni-solar calendar (Panchanga) computed from first astronomical principles.

## Status

**Phase 1 — calculation engine (done).** `src/engine/` is pure TypeScript with no React dependencies.
Every function returns `{ value, trace }`, where `trace` is a `CalculationTrace` (inputs, pipeline steps
with live substituted formulas, root-finder iteration logs, anomaly flags, and a "Proof of Genius" note).

| Module | What it does |
| --- | --- |
| `ayanamsha.ts` | Lahiri, True Chitrapaksha (Spica-anchored), Raman, KP, Surya Siddhanta (±27° trepidation), Sri Yukteswar, Tropical |
| `location.ts` | Presets (Ujjain, Varanasi, Prayagraj, New Delhi, Mumbai, New York, London), sunrise/sunset, sunrise-to-sunrise civil day |
| `panchanga.ts` | Tithi, Nakshatra + Pada, Yoga, Karana, Vara, orbital telemetry, root-found start/end times |
| `masa.ts` | New/Full Moons, Sankrantis, Amanta/Purnimanta months, Adhika/Kshaya Masa, Vriddhi/Kshaya Tithi |
| `rootfind.ts` | Bracketed Illinois regula falsi with a full iteration log |

**Phase 2 — Celestial Dial and Genius Telemetry (done).** `src/components/CelestialDial.tsx` draws the ecliptic
wheel (sidereal Rashi and Nakshatra rings with Pada ticks, a Sun-anchored Tithi ring, the elongation arc, and a
Moon whose lit limb faces the Sun). Switching Ayanamsha eases the sidereal rings by the exact delta against the
fixed tropical scale and shows a "What Changed?" panel. `src/state/derive.ts` caches limb, sunrise and month
results per interval so playback holds ~60 fps even at 1 month/s.

Phases 3–4 (👁 inspector, timelines, guided journey) follow.

## Scripts

```bash
npm install
npm test        # Vitest engine suite
npm run dev     # Vite dev server
npm run build
```
