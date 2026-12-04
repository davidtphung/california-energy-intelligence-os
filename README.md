# EIS · Energy Intelligence System

**Whole-project bible:** [MASTERFILE.md](./MASTERFILE.md)  
**Live:** https://eis.davidtphung.com  
**GitHub:** https://github.com/davidtphung/california-energy-intelligence-os

A modern interactive web app for **energy research, planning, and developer workflows** (California live grid plus US state catalog). Realistic sample data and an API-ready data model.

## Features

1. **Overview dashboard** - capacity, generation mix, load, storage, imports/exports, emissions KPIs  
2. **Scenario planner** - demand, solar/wind/storage buildout, retirements, hydro variability, imports, policy targets (2030 / 2035 / 2045 outputs)  
3. **Research workspace** - CEC, CAISO, EIA, utility, and policy source library; notes; assumptions tracker; citations  
4. **Data engineering** - entity model, pipeline status, quality checks, error log, last refresh  
5. **Developer panel** - editable JSON config, metric definitions, API tables, CSV/JSON export  

### UX

- Dark / light mode (persisted)
- Analyst · Planner · Engineer · Developer modes
- Filters: year, month, technology, region, scenario
- Chart drilldowns, scenario presets, export
- Responsive layout (desktop + mobile), accessible focus states, skip link

## Stack

- **React 19** + **TypeScript**
- **Vite 8**
- **Tailwind CSS 4**
- **Recharts**
- **Lucide** icons

## Quick start

```bash
npm install
npm run dev
```

Open the URL printed by Vite (typically `http://localhost:5173`).

```bash
npm run build    # production build
npm run preview  # preview production build
```

### Live data

The Overview panel pulls **today’s CAISO grid data** (no API key) via a same-origin proxy:

| Feed | Path |
|------|------|
| System status | `/api/live/caiso/systemstatus.csv` (CAISO Outlook) |
| Demand | `demand.csv` |
| Fuel mix | `fuelsource.csv` |
| Storage | `storage.csv` |
| Renewables | `renewables.csv` |
| Net demand | `netdemand.csv` |
| CO₂ | `co2.csv` |
| Weather | Open-Meteo (Central Valley proxy) |
| EIA-930 hourly, state profiles | Server env `EIA_API_KEY` on `/api/live/eia/*`. The key is not sent to the browser. Missing key renders EMPTY. |

Dev and `vite preview` proxy `/api/live/caiso/*` and serve `/api/live/eia/*` from `api/eia/handler.mjs`. Prod: `vercel.json` rewrites CAISO to `www.caiso.com/outlook/current/*`. Set `EIA_API_KEY` in the Vercel project. Do not use `VITE_EIA_API_KEY`.

Refresh: CAISO every 15 s when the tab is open (see `src/data/refreshRates.ts` and MASTERFILE.md).

## Project structure

```
src/
  types/           # Domain entities (plants, scenarios, pipelines, …)
  data/mockData.ts # Realistic CA sample data + generators
  context/         # Theme, filters, scenarios, notes
  components/
    layout/        # Shell, sidebar, header
    ui/            # Cards, KPIs, tabs, sliders, …
    charts/        # Capacity, mix, load, flows, map, compare table
    panels/        # Overview, Scenarios, Research, Data Eng, Developer
  lib/utils.ts     # Formatting, export helpers, tech colors
```

## Data model

| Entity | Purpose |
|--------|---------|
| `plants` | Generator / storage registry |
| `generation_hourly` | Energy by tech × region |
| `load_hourly` | Demand series |
| `storage_hourly` | Charge / discharge / SoC |
| `transmission_flows` | Imports, exports, internal paths |
| `policy_targets` | SB 100 and related milestones |
| `scenarios` / `assumptions` | Planner cases |
| `sources` / `notes` | Research workspace |
| `pipeline_runs` | Data engineering status |

Replace mock generators in `src/data/mockData.ts` with fetch calls to CEC, CAISO OASIS, EIA, etc. Types in `src/types/index.ts` are the integration contract.

## License

Private / internal use unless otherwise specified.
