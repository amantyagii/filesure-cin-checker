# Release verification checklist

## Completed in the build environment

- [x] Original core and code dictionaries unchanged (byte-for-byte comparison).
- [x] All 43 automated tests pass (34 validator, 9 UI logic).
- [x] Browser smoke test script syntax-checked.
- [x] Static build produces only the required seven files.
- [x] Local server serves the page, styles, source modules and sources file.
- [x] User confirmed the previous 40 tests, sample and filters locally.
- [x] Reviewed mobile media queries, wrapping, responsive detail/summary grids and touch targets.
- [x] Reviewed keyboard tab order, shortcut, focus handling and status announcements in code.

## Browser checks to complete before public submission

A real browser was not available in the build environment. The checks below are
not certified as passed. Run the browser script in the README or check manually.

- [ ] Open the page at desktop width. Load sample: 6 total, 3 valid format, 1 needs review and 2 invalid.
- [ ] Use the three filters; verify matching results and the All reset.
- [ ] Resize in DevTools to 320 px, 375 px, 768 px and 1440 px. Check the page does not horizontally scroll or clip results, controls or the MCA notice.
- [ ] Paste a long malformed string and verify it wraps on mobile.
- [ ] On mobile, scroll through results and tap Check, Clear, Load sample and each filter.
- [ ] Reload and use only the keyboard. Tab to Skip to identifier input; Enter jumps to the form.
- [ ] Tab / Shift+Tab through controls. Verify a visible focus outline and no trap.
- [ ] In the textarea, Enter inserts a newline and Ctrl/Cmd+Enter validates, focusing Results.
- [ ] From the results heading, Tab to filters and activate them using Enter or Space.
- [ ] Submit blank input and confirm the error appears and focus returns to the textarea.
- [ ] Activate Clear; confirm no results and input focus.
- [ ] Test a duplicate on a later line, unknown state/type codes and a corrected malformed input.
- [ ] Confirm LLPIN state and year say Not encoded and listing says Not applicable.
- [ ] Verify the MCA limitation and official portal link remain visible and accurate.
- [ ] After deployment, visit the actual public URL in a private browsing window and repeat the sample and keyboard/mobile checks.
- [ ] Submit the public deployment and repo URL only after review.

## Scope

This is a format and code checker, not a registry verification service.
Industry code assignment, historical code completeness and entity existence are
not verified. No identifier input is transmitted to MCA or a third-party API.
