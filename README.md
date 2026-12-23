# OCHAGWU Invoice

By **Isaac Ochagwu Ijachi** 🇳🇬

Create professional **invoices, quotations and receipts** — in Nigeria mode
or whole-world mode — fully offline. No account, no ads, no tracking; your
data never leaves your device.

![OCHAGWU Invoice](screenshot.png)

## Features
- 🇳🇬 **Nigeria mode**: ₦ NGN, 7.5% VAT by default, bank transfer details
  (bank / account name / account number) printed on the document, WhatsApp
  sharing with Nigerian numbers auto-converted to international format.
- 🌍 **Whole-world mode**: 18 currencies (USD, GBP, EUR, GHS, KES, ZAR, CAD,
  AUD, JPY, CNY, INR, AED, CHF, XOF, EGP, MAD, BRL, NGN), adjustable tax.
- Invoice / Quotation / Receipt with automatic numbering (INV-0001, QUO-…,
  REC-…), issue & due dates, business + client address/email/phone.
- Unlimited line items, % or fixed discount, tax/VAT, shipping, amount paid,
  balance due, and Paid / Partly paid / Unpaid / Overdue status.
- **PDF export** (real generated PDF, multi-page), share sheet, WhatsApp,
  and print. Saved documents, clients and your business profile are stored
  locally; search, reopen, duplicate, mark paid/unpaid, delete.
- Free forever for everything in v1.0. A Premium concept screen ($1.99
  one-off, no subscription) previews future extras — nothing is charged.
- 🎄 Christmas seasonal theme 1–27 December, auto-off 28 December
  (shared `seasonal.js`, same on Android and Windows).

## Run / test
Open `index.html` in any browser, or:
```bash
node tests/test_invoice.js   # 40 tests: totals, VAT, discount, currency, PDF, seasonal
bash android/build-apk.sh    # debug-signed APK (direct install)
bash windows/build-windows.sh # Windows EXE (Neutralino, embedded resources)
python3 windows/build-msix.py 1.0.0.0  # unsigned MSIX; Store re-signs
```

## Platforms
- Android: package `com.isaac.ochagwuinvoice`, v1.0 (versionCode 1),
  minSdk 24, targetSdk 34, no permissions, cleartext off. Debug-signed for
  direct install; Play upload needs Isaac's upload keystore + AAB.
- Windows 10+ (x64): portable EXE + NSIS installer + MSIX for the
  Microsoft Store (publisher OCHAGWU). See `STORE-LISTING.md`.

## Privacy
See `PRIVACY.md` — everything is stored only on your device.

## Licence
Original code and artwork by Isaac Ochagwu Ijachi. No third-party libraries
in the app itself (Windows shell: Neutralinojs, MIT).
