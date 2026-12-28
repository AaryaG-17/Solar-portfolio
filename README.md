# Solar System Portfolio

## Setup
    npm install
    npm run dev

Versions are pinned to React 18 with React Three Fiber 8 and drei 9 so the peer dependencies line up without `--legacy-peer-deps`.

## Where things live
- `src/data/bodies.ts` — every planet, moon, and its resume content. Edit this file to change the portfolio.
- `src/components/SolarScene.tsx` — the 3D scene, orbit logic, and camera rig.
- `src/components/SideMenu.tsx` — the hideable left menu.
- `src/components/InfoPanel.tsx` — the info card and "Back to overview" button.
- `src/store.ts` — shared state (focused body, menu open, transition settled).

## Notes
- All resume text is `PLACEHOLDER` until replaced.
- Camera transition length is `TRANSITION_SECONDS` in `SolarScene.tsx`.
