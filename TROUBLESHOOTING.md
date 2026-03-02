# Troubleshooting chemistry tools

Use this guide when the 3D viewer shows "Could not render structure", RDKit validation fails, or chemistry tools behave unexpectedly.

## 1. Run in-app diagnostics

1. Start the app (`cd client && npm run dev`, then open http://localhost:5173).
2. Click **Diagnostics** in the header.
3. Click **Run diagnostics**.
4. Check the results. Each step is also logged to the browser console with prefix `[ochemtutor-diagnostics]`.
5. Click **Copy report** and paste it into a file or issue so you can share it.

**What the tests do:**

| Step | What it checks |
|------|-----------------|
| environment | User agent, viewport, base URL |
| wasm_url | Resolved URL for RDKit WASM |
| wasm_fetch | Whether the WASM file returns 200 (HEAD request) |
| webgl | WebGL (or WebGL2) context and GPU info |
| rdkit_init | RDKit WASM loads and initializes |
| rdkit_molblock | `getMolblock("CCO")` returns a valid MOL string |
| 3dmol_import | 3Dmol library loads and exposes `createViewer` |
| 3dmol_createViewer | `createViewer(div, opts)` succeeds |
| 3dmol_addModel | `addModel(mol, "sdf")` succeeds |
| 3dmol_setStyle | `setStyle(...)` succeeds |
| 3dmol_zoomTo | `zoomTo()` succeeds |
| 3dmol_render | `render()` succeeds |

If a step fails, the step name and any error detail are in the report and in the console.

## 2. Console logging for 3D viewer

When you open **3D view** for a structure, the console logs each step:

- `[MoleculeViewer3D] createViewer...`
- `[MoleculeViewer3D] addModel(sdf)...`
- `[MoleculeViewer3D] setStyle...`
- `[MoleculeViewer3D] zoomTo...`
- `[MoleculeViewer3D] render...`
- `[MoleculeViewer3D] done.`

If you see an error right after one of these lines, that step is where it failed.

## 3. Run in a test browser with full console log

Some environments (e.g. Cursor’s embedded browser) may restrict WebGL or network. Run the app in a normal browser and capture logs:

### Option A: Chrome with console open

1. Start dev server: `cd client && npm run dev`.
2. Open Chrome and go to http://localhost:5173.
3. Press **F12** (or Right‑click → Inspect) and open the **Console** tab.
4. Run **Diagnostics** (header → Diagnostics → Run diagnostics).
5. Try **3D view** for a validated SMILES (e.g. CCO).
6. Copy or save the console output (right‑click in console → Save as... if available, or select all and copy).

### Option B: Chrome with verbose logging (optional)

1. Close all Chrome windows.
2. Start Chrome from the command line with logging:
   - **Windows (cmd):**  
     `"C:\Program Files\Google\Chrome\Application\chrome.exe" --enable-logging --v=1 http://localhost:5173`
   - **macOS:**  
     `/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome --enable-logging --v=1 http://localhost:5173`
   - **Linux:**  
     `google-chrome --enable-logging --v=1 http://localhost:5173`
3. Chrome will write logs to a file (e.g. `chrome_debug.log` in the user data directory). Run diagnostics and 3D view, then inspect that file.

### Option C: Automated test with Playwright (optional)

You can use Playwright to open the app, run diagnostics, and save the report and console log to files.

1. Install dependencies and Chromium (once):
   ```bash
   cd client
   npm install
   npx playwright install chromium
   ```
2. Start the dev server in one terminal: `npm run dev`.
3. In another terminal, from `client`:
   ```bash
   npm run diagnostics:browser
   ```
4. Output is written to `client/diagnostics-report.txt` and `client/diagnostics-console.log`. The script exits with code 1 if any diagnostic step failed.

If you see `Cannot find package 'playwright'`, run `npm install` in the `client` folder first.

## 4. Common fixes

- **wasm_fetch fail (404):** The WASM file must be at `client/public/RDKit_minimal.wasm`. Copy it from `client/node_modules/@rdkit/rdkit/dist/RDKit_minimal.wasm` if missing. Restart the dev server.
- **webgl fail:** Use a different browser (Chrome/Firefox) or machine; the environment may not support WebGL (e.g. some embedded or headless browsers).
- **3dmol_createViewer fail:** Often same as WebGL (context creation failed). Run in a standard browser.
- **3dmol_addModel fail:** MOL block format may be wrong. Check the `rdkit_molblock` step: it should show a line count and sample lines. If RDKit returns a valid MOL block and addModel still fails, the 3Dmol SDF parser may have a bug for that structure; try another SMILES (e.g. `O` or `c1ccccc1`).
- **3D viewer shows "3D viewer library not ready" or "Could not load 3D viewer library":** The 3D viewer loads the 3dmol library with **dynamic** `import("3dmol")` (same as diagnostics), not a static top-level import. The 3dmol package is UMD/CJS; with Vite’s pre-bundling, a static default import can expose the wrong shape (no usable `createViewer`), while dynamic import returns the same module object that diagnostics use. Do **not** change `MoleculeViewer3D.jsx` to use `import ThreeDmol from "3dmol"` at the top level—keep the dynamic `await import("3dmol")` inside the effect.

## 5. Log panel in the app

The **Log** panel at the bottom of the chat logs each API request and response. Use it to see whether the backend is reached and what it returns. Expand entries to see full request/response detail.
