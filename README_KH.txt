KHMER PDF AI VERSION 4 — BEST MODE

Version 4 was redesigned for Khmer PDFs whose visible text is correct but whose embedded text layer is broken.

WHY THE OLD VERSION FAILED
- Some PDFs contain mixed embedded fonts/encodings.
- Khmer vowels, coeng and combining marks can be stored as separate positioned glyphs.
- A PDF can look perfect visually while copy/paste or PDF.js extraction is wrong.
- Exporting that broken text to Word cannot fix it.

WHAT V4 DOES
1) Auto Best analyzes the text layer.
2) If the text layer has broken Khmer marks/spaces, it automatically switches to OCR.
3) Local OCR renders each page at 300 DPI and recognizes khm+eng.
4) Khmer Repair joins detached dependent vowels, signs and coeng sequences.
5) Optional Google Vision DOCUMENT_TEXT_DETECTION is included for difficult scans/PDFs.
6) Editable Word keeps clean text and page breaks.
7) Original-Look Word preserves the page visually (not editable).
8) Browser speech + optional Azure Khmer Neural Voice.

RECOMMENDED SETTINGS FOR THE 68-PAGE TEST PDF
- Engine: Auto Best
- OCR DPI: 300
- Layout: Auto Page
- Cleanup: Gentle grayscale + contrast
- If local OCR still makes mistakes in stylized headings, use Google Vision OCR.

GOOGLE VISION
- Create a Google Cloud project.
- Enable Cloud Vision API.
- Create an API key and restrict it to your GitHub Pages domain if possible.
- Enter the key in the app and select Google Vision OCR.
- The key is only stored in sessionStorage by the app.

SECURITY
- Do not put API keys into GitHub source code.
- For a public/production app, the best architecture is a backend/serverless proxy with secrets stored as environment variables.

UPLOAD THESE FILES TO GITHUB
- index.html
- app.js
- manifest.webmanifest
- sw.js
- icon.svg
- README_KH.txt

AFTER UPLOAD
GitHub Pages may show the old PWA because of cache.
Open the site, refresh twice, or Chrome > Site settings > Clear & reset, then reopen it.
