# OCR results log

Record every real label photo used to tune `client/src/config/ocrThresholds.js`.
Aim for 10+ photos across biscuit, namkeen, beverage, dairy and noodles.

**Status:** waiting for real photos from the owner. No rows yet; the thresholds are still the starting values.

| # | Product type | Photo (file / conditions) | Card | Tesseract score / level | Read right | Failed / misread | Gemini used? | Gemini fixed it? | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 1 |  |  | ingredients |  |  |  |  |  |  |
| 2 |  |  | nutrition |  |  |  |  |  |  |

## How to fill a row
1. Run the app (`npm run dev`), open it on a phone on the same Wi-Fi or use the deployed URL.
2. Photograph the card, note the badge score and level, and compare the text with the pack.
3. If the level is `low`, try the Gemini read (with consent) and note whether it fixed the misreads.
4. After 10+ rows, adjust the cut-offs in `ocrThresholds.js` so clear photos read `ok` and bad ones `low`, and note the change below.

## Threshold changes
| Date | Setting | Old | New | Why (which rows) |
|---|---|---|---|---|
