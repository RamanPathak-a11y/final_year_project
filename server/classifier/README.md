# Label classifier (Node, no dependencies)

    node run_tests.js          # runs 10 test labels, writes test_report.txt
    const { loadData, buildIndex, classify } = require('./classify');
    const data = loadData();   // reads ./datasets/*.json (or DATA_DIR)
    const idx = buildIndex(data);
    classify({ category, ingredientsText, nutrition, fssaiCategory?, soldAs?, componentCategories?, satisfiedNotes? }, data, idx);

## What it does
1. Nutrition: 2+ high of {added sugar, saturated fat, sodium} = red; one = yellow; trans fat over 2% of fat = red. Energy never changes the colour.
2. Additives: INS code or name -> dataset entry (or INS group, or the Compendium INS list) -> limit row for the product's FSSAI category.
   Statuses: permitted, permitted_via_carry_over, permitted_with_conditions, listed_in_related_category, no_row_for_category,
   identified_unverified, unrecognized, permitted_general_regulation, not_permitted_in_category, prohibited, not_permitted.
3. Ingredients: dictionary match with top-3 position weighting (sub-ingredients of a compound ingredient never count as top 3).
4. Processing level from distinct marker categories.
5. Overall colour = worst layer, with the reasons listed.

## Read this before trusting a result
- Test A is rebuilt from the earlier noodles analysis, not re-read from the photo. B-K are constructed. None is a real label check.
- Nutrition cut-offs are reconstructed from the draft HFSS proposal and are not verified (confidence is reported as 'partial').
- 1,206 limit rows were extracted by a table parser and keep the parser's category code (marked auto_extracted). 30 random ones were checked against the PDF; hand-entered rows were checked against a parse of every cited page.
- "no_row_for_category" means the dataset has no row. It can be a gap in the dataset and is never reported as banned.
- Limits are shown but not compared: labels do not print additive quantities.
- Footnotes containing "only" make a row conditional unless the product type satisfies them (rules file: conditions_satisfied_by_product_type).
