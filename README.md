# Next Set
Lifting, food and steps in one place. Static app, no server code. Data lives on the phone and, with an account, in Supabase.

- `src/engine.js` picks lifts, weights, targets and check-ins. `src/lifts.txt` is the lift list. `src/foods.js` holds foods and ideas.
- `src/app.js` draws the screens, `src/store.js` saves and backs up, `src/scan.js` reads barcodes.
- `npm install`, `npm test`, `npm run build` (writes `site/`), `node tools/serve.mjs 4190` to try it.
- `tools/assets.py` builds `site/3d` from the talktofit-3d-exercises repo (MIT, see `site/licenses.txt`).
