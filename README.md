# FileSure CIN / LLPIN Checker — v1.0.0

A browser-based, client-side validation and decoding tool for Indian company and LLP identifiers. Paste one identifier per line and view format status, all validation messages, and the information encoded in the identifier.

## Architecture

Plain HTML, CSS and browser JavaScript. The unchanged validation engine is an ES module with no runtime dependencies, so it also runs in Node.js tests. The development server only serves static files. No backend application, API key, database, or build pipeline is required.

```
filesure-cin-checker-release/
├── .gitignore
├── .nojekyll
├── index.html
├── styles.css
├── app.js
├── package.json
├── README.md
├── SOURCES.md
├── RELEASE-CHECKLIST.md
├── src/
│   ├── codes.js
│   └── validator.js
├── scripts/
│   ├── demo.js
│   ├── build.js
│   ├── browser-check.js
│   └── serve.js
└── test/
    ├── validator.test.js
    └── ui.test.js
```

## Run locally

Install Node.js 20+ and open this folder in VS Code. In the terminal:

```sh
npm start
```

Open **http://localhost:8000** in your browser. Keep the terminal running while using the page. Press Ctrl+C to stop it. No npm install is necessary. If port 8000 is busy, use another port (PowerShell: `$env:PORT=8001; npm start`) and open that port instead.

Do not open index.html directly as a file: browser ES module imports require a local HTTP server.

## Try the page

- Select **Load sample** for six synthetic examples spanning all three statuses.
- Paste a batch and select **Check identifiers**. Results preserve original line numbers and display all errors/warnings.
- Use the status filters to narrow the results. Duplicate entries remain visible.
- Editing the input clears old results, so stale results cannot be mistaken for new ones.
- Select **Clear** to reset the page.

The MCA limitation is displayed prominently above the input. No pasted identifiers are transmitted to MCA or another server.

## Tests and accessibility

```sh
npm test
npm run demo
npm run build
```

43 automated checks pass: 34 original validator tests and 9 UI logic tests
using a minimal DOM double. The tests cover parsing, warning/error behavior,
rendering, filters, duplicates, stale results, clear, Ctrl/Cmd+Enter, and focus management.
The static build is verified separately.

Keyboard behavior:

- Tab to the skip link and press Enter to jump to the identifier form.
- Tab and Shift+Tab move between native controls; visible focus outlines show the active control.
- Enter or Space activates buttons and filters.
- Enter inside the textarea inserts a newline. Ctrl+Enter (or Cmd+Enter on Mac) checks the batch.
- Successful checks transfer focus to the results heading. Empty submissions focus the input. Clear restores input focus.
- A status announcement reports the summary and filtered result count.

### Optional browser smoke test

The release includes a repeatable Playwright check for actual browser keyboard
navigation, result filters, clear, errors, and overflow at 320, 375, 768 and 1440 px.

To run using an already installed Google Chrome (Windows PowerShell):

```powershell
npm install --no-save --package-lock=false playwright
$env:PLAYWRIGHT_CHROME="1"
npm run test:browser
```

Alternatively, use Playwright Chromium:

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm run test:browser
```

These are optional development-only tools; the checker and the normal test suite
have zero dependencies. The browser script has been syntax-checked but could
not be executed successfully here because a supported browser binary was
unavailable. See RELEASE-CHECKLIST.md for the manual release checks.

## Publish on GitHub Pages

This project is a normal static site; no API key or hosting backend is required.

1. Extract the release ZIP and open the inner project folder.
2. Run `npm test` and `npm start` for a final local review. Stop the server with Ctrl+C.
3. Create a GitHub repository called `filesure-cin-checker`. Choose public if the assignment requires a publicly accessible link and you have permission to share your code; do not include private assignment materials or data.
4. Commit the project files to the `main` branch. The included `.gitignore` excludes optional dependencies and generated output. Keep `index.html` at the repository root.

   If using Git from VS Code:

   ```sh
   git init
   git add .
   git commit -m "Release CIN and LLPIN checker"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/filesure-cin-checker.git
   git push -u origin main
   ```

   Replace YOUR_USERNAME with your real GitHub username. Use a new empty repository to avoid history conflicts, and authenticate with your account if prompted. Alternatively upload the source files through GitHub's web UI, including the hidden `.nojekyll` file.

5. Open the repository's **Settings → Pages**. Choose a branch-based deployment, then `main` and `/(root)`, and save.
6. Wait for the Pages deployment to succeed. Open the URL shown in Pages settings (normally `https://YOUR_USERNAME.github.io/filesure-cin-checker/`).
7. Repeat the manual test checklist on the public URL and submit the URL and repository link if required.

Official guide: [GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

### Other static hosting

Run `npm run build` to generate `dist/` containing only the deployable files. Upload
the contents of `dist/` to a static host. All CSS/module links are relative, so
the page can be served from a repository subpath. The development server, tests,
and Node.js are not required in production.

No public deployment has been performed as part of this release package.

## Use the validation engine

```js
import { validateIdentifier, validateBatch } from './src/validator.js';

const single = validateIdentifier('U72900UP2020PTC123456');
const batch = validateBatch('U72900UP2020PTC123456\nAAB-1234');
console.log(batch.summary);
console.log(batch.results);
```

The public API returns structured objects, never HTML.

### Status contract

| status | Meaning |
| --- | --- |
| valid_format | Pattern matches, applicable plausibility check passes and lookup codes are recognised locally. |
| needs_review | Pattern matches but a state/company type code is absent, provisional or disputed in the local reference. |
| invalid | Pattern mismatch or year plausibility error (see errors and formatValid). |

`formatValid` describes syntax only; for example, a future incorporation year
has a correct syntactic shape but an invalid application-level value.
Every row has `registrationVerification: "not_checked"`. Never use
`valid_format` as proof of registration, active status or current listing.

Errors and warnings contain stable codes, fields and human-readable messages.
The UI renders all of them. A duplicate warning does not change the
underlying validation status. Null decoded fields mean unavailable: for a valid
LLPIN, display state/year as "Not encoded", and for a CIN with an unknown code,
display "Unknown code" plus the raw code. For malformed entries no decoded
details are returned. A syntactically correct CIN with an implausible year
still exposes its raw parsed fields; the errors make clear that it failed the
plausibility policy.

### Assumptions and limitations

- Trim surrounding whitespace, uppercase only ASCII lowercase letters, ignore
  blank lines and preserve original line numbers and duplicate inputs.
- Reject internal whitespace, Unicode lookalikes and nonstandard punctuation;
  don't silently repair separators. Type detection for malformed input is a
  diagnostic heuristic, not an identification.
- Year 0000 and future years fail an application plausibility check. No
  arbitrary earliest company incorporation year is enforced.
- The reference map is intentionally incomplete and can include historical
  state labels. A state name refers to the encoded registration code, not proof
  of an entity's present registered office. CG is a provisional mapping based
  on a secondary CIN guide; CT is observed in company documents. CG and the
  conflicting FLC descriptions trigger review warnings. See SOURCES.md.
- Industry/NIC codes are checked for numeric shape only. No claim that every
  five-digit number is an assigned industry code.
- No restrictions on numeric sequence zero, serial ranges, letter combinations
  or listing/company-type combinations without a reliable authoritative rule.
- LLPIN state and year are not encoded; listed status is not applicable.
- Neither CIN nor LLPIN is verified against the MCA database. Company names,
  registration existence, live status, current address and current listing
  require an official lookup. FCRN/FLLPIN and other identifiers are out of scope.
- Samples and tests are synthetic, not claims that the entities exist.

