# Clean Plates
Lifting, food, water and steps in one place. Static app, no server code. Data lives on the phone and, with an account, in Supabase.

- `src/engine.js` picks lifts, weights, targets and check-ins. `src/lifts.txt` is the lift list. `src/foods.js` holds foods and ideas.
- `src/app.js` draws the screens, `src/store.js` saves and backs up, `src/scan.js` reads barcodes.
- `npm install`, `npm test`, `npm run build` (writes `docs/`), `node tools/serve.mjs 4190` to try it.
- `tools/assets.py` builds `docs/3d` from the talktofit-3d-exercises repo (MIT, see `docs/licenses.txt`).
- The older lift screen, with every set in a row, is in commit `5acfd09` (`vLift` in `src/app.js`, `.sets` in `src/style.css`). Kept in case we go back to it.
