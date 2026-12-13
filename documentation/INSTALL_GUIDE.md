# Installation and Run Guide

## Requirements
- A current desktop or mobile browser (Chrome, Edge, Firefox, Safari) with JavaScript enabled. WebGL is needed only for the 3D page.
- Node.js 18 or later is **optional**, needed only to run `tests/run-node.js` or to rebuild the data bundle.

## Run without a server
1. Extract the ZIP, keeping the folder structure.
2. Double-click `index.html`.

All JSON data are loaded from `data/bundle.js` (a script file), so no `fetch` call is blocked by the browser's file:// rules.

## Run with a local server (optional)
```
cd project-folder
python3 -m http.server 8080
```
Then open http://localhost:8080/.

## Rebuild the data bundle
If you edit any file in `data/` or any source file and want the Project Builder to see the change:
```
node tools/build-bundle.js
```

## Run the tests
```
node tests/run-node.js          # prints each test
node tests/run-node.js --json   # also writes tests/results.json
```

## Troubleshooting
| Symptom | Cause and fix |
|---|---|
| Red banner "Data bundle not found" | data/bundle.js is missing. Run `node tools/build-bundle.js`. |
| 3D page shows "3D view unavailable" | The browser cannot create a WebGL context. Enable hardware acceleration or use another browser. The Analysis page still works. |
| History is empty after reopening | Browser storage was cleared or a private window was used. |
| Edited rules disappeared | Site data was cleared. Export kb.json from the explorer to keep a copy. |
