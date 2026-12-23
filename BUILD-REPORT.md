# OCHAGWU Invoice — Build Report (23 Dec 2026)

Approved by Isaac Wed 23 Dec 2026. Built following existing OCHAGWU app
patterns (WebView APK + Neutralino EXE + hand-rolled MSIX + seasonal.js).

## Delivered
- `builds/ochagwu-invoice-v1.0.apk` (30K, debug-signed, v2/v3 verified)
  → `~/workspace/your_files/Invoice-v10.apk`
- `builds/OchagwuInvoice.exe` (2.6M portable, PE32+ x64, embedded resources)
  → `~/workspace/your_files/Invoice-v10.exe` (+ OchagwuInvoice.exe copy)
- `~/workspace/your_files/OchagwuInvoice-Setup.exe` (880K NSIS installer,
  desktop-shortcut option, welcome naming Isaac Ochagwu Ijachi)
- `builds/OchagwuInvoice_1.0.0.0_x64.msix` (962K, unsigned — Store re-signs)
- `screenshot.png` / `store/store-screenshot-1.png` (1280×800, PIL-rendered
  faithful UI preview; no headless browser on this VM — visually inspected)
- README.md (full name), PRIVACY.md, STORE-LISTING.md (listing + what's new)

## Features
Nigeria mode (NGN, 7.5% VAT default, bank details, WhatsApp NG→intl) +
whole-world mode (18 currencies, adjustable tax); Invoice/Quotation/Receipt,
auto-numbering, clients/items, %/fixed discount, shipping, part-payment,
Paid/Partly paid/Unpaid/Overdue, local storage (docs/clients/profile,
search/duplicate/mark paid/delete), real multi-page PDF export, share,
WhatsApp, print, live preview, responsive, Christmas theme Dec 1–27
auto-off Dec 28, Premium $1.99 one-off concept screen only (no payment/ads).

## Tests
- `node tests/test_invoice.js` — 40 tests, 0 failures (totals, VAT rounding,
  discount caps, currency formats, status, numbering, WhatsApp, PDF header/
  escaping/xref/multi-page, seasonal on/off).
- APK: apksigner verify v2+v3 true; aapt2 badging com.isaac.ochagwuinvoice
  v1.0 code 1, minSdk 24, targetSdk 34, label OCHAGWU Invoice, no permissions.
- EXE: PE32+ GUI x86-64, embedded resources contain app code. Cannot run
  headless here (no Wine/Windows) — needs Isaac's Windows test.
- MSIX: zip test OK; every AppxBlockMap.xml SHA-256 block hash re-verified
  against payload; manifest identity OCHAGWU.OCHAGWUInvoice, publisher
  CN=842A765F-A754-4A08-90F0-3826F04445FE (same as other OCHAGWU apps).

## Store readiness
Package + assets + listing ready for parent browser submission. Parent must
reserve name "OCHAGWU Invoice" in Partner Center; if the assigned identity
name differs from OCHAGWU.OCHAGWUInvoice, edit windows/build-msix.py and
rebuild (1 command). Do NOT declare IAP (Premium is concept-only in v1.0).
Play: needs AAB + Isaac upload keystore later; no-permissions utility.

## GitHub
https://github.com/OCHAGWU-001/ochagwu-invoice (public, main, pushed 23 Dec 2026)
