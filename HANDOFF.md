# Handoff: BTech food-label scanner (India, FSSAI-anchored)
Updated after the real noodles-label test. Read this first in a new chat.

## 1. Goal and stack
Scan a nutrition table and ingredient list; return Green/Yellow/Red with three sections (nutrition, additives, ingredients).
Stack chosen by the user: Node + Express (server, port 5000) + React/Vite (client, port 5173), tesseract.js OCR in the browser,
JSON datasets now, MongoDB later. No Python in the project itself. An earlier prototype ZIP (Node/React) exists on the user's machine
with OLD datasets and OLD logic; classify.js in this handoff is the newer engine and still has to be wired into that server.

## 2. Design decisions (locked)
- FSSAI only for risk status. The Compendium INS list is an identification layer only (it says so itself). No EU judgements.
- Pipeline: nutrients -> additives -> ingredients. Unmatched items fall back to identification, then "unrecognized". Nothing is silently dropped or called banned.
- Nutrition: red if 2+ of {added sugar, saturated fat, sodium} are high; trans fat over 2% of fat is a hard flag; energy never drives colour.
- Overall colour = worst layer, with the reason named. Top-3 ingredient weighting. NOVA-style processing badge (5+ marker categories = ultra-processed).
- Colours are a closed list (regulation 3.1.2): an unlisted synthetic colour is prohibited, not a data gap. Other additive classes are NOT closed lists.

## 3. Current state (counts taken from the files)
- additives.json: 66 additives, 1,746 (additive, category, limit) rows. 540 hand-entered and checked against their cited pages; 1,206 auto-extracted by a table parser (marked auto_extracted, parser category codes, 30 random rows spot-checked against the PDF, all correct).
- ingredients.json 39 entries; ins_identification.json 521; fssai_notes.json 303 numbered + 16 coded notes; prohibited_substances.json 9 items.
- Categories covered: snacks 15.x, noodles/pasta 6.4.x, bakery 7.x, beverages 14.1.x, confectionery 5.x, sauces/soups/mustard 12.x, dairy 1.x, sugars/sweeteners 11.x, eggs 10.x, meat 8.x and fish 9.x (only already-tracked additives for meat and fish).
- classify.js (plain Node, no dependencies) + 11 test labels (A, A2, B, C, D, E, F, G, H, J, K): 29 of 29 checks pass.

## 4. Real-label result (instant noodles, from the user's two screenshots)
OVERALL RED. Nutrition red (sodium 1,000 mg > 900, saturated fat 8.2 g > 6). Palm oil is the 2nd ingredient (top-3, high risk). 9 processing markers = ultra-processed.
Additives: 451(i) and 150d permitted for 6.4.3; potassium chloride, guar gum, potassium carbonate and sodium carbonate are listed only under 6.4.1/6.4.2 (reported as "listed in related category", yellow, never banned);
"Flavour Enhancers & Acidity Regulators" names no additive or INS (cannot be checked; labelling regulation 5(5) asks for a name or INS - verify on the physical pack).
Caveats: ingredient screenshot cropped after "Permitted Colour (150d)"; it is a web listing, not the pack. Tests B-K are constructed, not real labels.

## 5. Open items
1. Run 3-5 REAL labels of other types (biscuit, namkeen, beverage, dairy). Only noodles is real so far.
2. HFSS per-100g thresholds are unverified placeholders (FSSAI rule was before the Supreme Court). Confidence is reported "partial" until fixed.
3. Added sugar conflict: FSSAI labelling reference 50 g/day vs ICMR-NIN 2024 "under 5% of energy" (about 25 g). Decide and cite one.
4. Integrate classify.js into the Express server (/api/analyze) and the React UI; later move JSON to MongoDB.
5. Download FSSAI's 12 Feb 2018 potassium bromate direction itself (only the web-listing title was seen).
6. Allura Red AC (129): in Appendix A but not in the 2011 eight-colour list; Appendix A treated as governing. Confirm.
7. No amendment after the Dec 2022 Compendium was checked except flags inside the PDFs. Check FSSAI for a newer compendium.
8. Ingredient dictionary gaps ("vegetable fat", "carbonated water"); no Hindi/regional aliases yet.
9. Meat/fish: only tracked additives captured; some fish sub-category titles unread; footnotes 63, 177, 267 truncated.

## 6. Corrections already made (do not repeat these errors)
INS 128 is Red 2G; Ponceau 4R is 124. INS 162 is Beet red; grape skin extract is 163(ii). 500(i) is sodium carbonate; 500(ii) is bicarbonate.
Potassium bromate is 924a (924b calcium bromate). Four footnotes written from memory were wrong (183, 157, 141, 207). One sulphite row was filed under 12.6 instead of 12.5.2.
Iced-tea "no colours" rule must only fire for iced tea. Rows whose footnote says "only" are conditional, not plain permission. Sub-ingredients of a compound ingredient never count as top 3.
nutrient_thresholds instant_noodles was wrongly marked verified; now verify_needed=true.
Working rule: trust a number only if it traces to a PDF page; category labels on meat, fish and parser-filled rows come from table layout and deserve a second look.

## 7. Files and what to upload to a new chat
See NEW_CHAT_START.md (upload list in priority order and a paste-ready first message).
