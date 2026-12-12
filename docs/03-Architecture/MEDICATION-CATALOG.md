# Medication catalog: source research and plan (2026-12-11)

**Status (2026-12-12): D2 approved and implemented; D1 deferred.** The catalog covers generic (active ingredient) names from RxNorm plus WHO INN and Arabic names from Wikidata. Egyptian brand names are not included because no source with documented permission is available.

## Goal

Let patients record the medicines they already take accurately: brand or generic search, typo-tolerant, Arabic and English, explicit confirmation of the exact product, multiple entries, duplicate warning, manual entry, edit and remove. Dose and schedule are always typed by the patient. The catalog never suggests doses, schedules or substitutions. The emergency contract is unaffected: `medications[{ name, dose, schedule }]` stays free text, and the catalog only helps fill `name`.

## Sources evaluated

| Source | Coverage | Provenance and licence | Arabic | Structure | Verdict |
|---|---|---|---|---|---|
| Egyptian Drug Authority (EDA) public drug search | Official Egyptian register | Official, but no open-data download or reuse licence was found. Bulk extraction would mean scraping a government site whose terms we have not confirmed. | Official Arabic names not confirmed | Web search only | Do not scrape. Ask the EDA for a data extract or written permission (D1). |
| EDA National Drug Formulary and Antimicrobial Formulary (PDF) | Selected generics by therapeutic class | Official publications; reuse terms not stated | Partly | PDF | Useful to check accuracy by hand. Not a catalog. |
| `free757/egyptian-drug-database` (fork of `karem505/…`) | About 25k Egyptian products | Labelled CC0 by the uploader. **The source is not stated and there is no permission from the data owner.** Its Arabic names are machine phonetic transliterations, not registered names. | Transliterated, not real | CSV/JSON; strength and form only inside the name | Reject: unverifiable provenance, and the Arabic names would invent medical text. |
| `abduallahJamal/eg-drugs` (fork of `mahmoudfalous/…`) | About 27.6k products, with prices and barcodes | Labelled CC BY 4.0. **Source not stated; "automated synchronization" suggests scraping;** no owner permission. | Arabic field present, origin unknown | CSV/JSON/SQLite and a public API | Reject as a bundled source until its provenance is proven. Never call its API with patient data. |
| `mahmagha/eda-viewer` | Copy of the EDA register, enriched | States the source is the EDA public search; no repository licence | Unknown | Browser app | Not a dataset; same EDA permission question. |
| **RxNorm Current Prescribable Content** (US NLM) | US prescribable products: ingredients, brands, strengths and dose forms | `RxNorm_full_prescribe_12072026.zip`, release 2026-12-07, labelled **"no license required"** on the NLM files page (MD5 `39d54c59bc981c02b063b8f053d0bcc4` as listed there). File name, date and MD5 were read from the page, not yet checked against a download. NLM names and RXCUIs are public domain; NLM asks for a specific acknowledgement and citation. Monthly and weekly updates. | No | RRF files | **Recommended as a base for generic (active ingredient) names, with a required international-name synonym layer.** RxNorm uses US adopted names, which differ from the international non-proprietary names (INN) used in Egypt for some common drugs: acetaminophen/paracetamol, albuterol/salbutamol, epinephrine/adrenaline, glyburide/glibenclamide, meperidine/pethidine. US brand names are of limited use in Egypt. |
| WHO ATC/DDD index | Classification of active substances | Electronic copy from the WHO Collaborating Centre; reuse terms not confirmed | No | Excel/XML | Not needed for name entry. Revisit only for classification. |

## Recommended design (after approval)

1. **Synonym layer (required):** map US names to INN names (paracetamol, salbutamol and others) so Egyptian users find the names they know. Each mapping needs a cited source, such as the WHO INN lists, and review.
2. **Build-time script** (`tools/catalog/`) that reads a locally downloaded RxNorm prescribable release and emits a small JSON index of ingredient (IN, MIN) and, optionally, clinical-drug names with strength and dose form. The output records source, release date and MD5. Raw files stay out of Git.
3. **Frontend:** the index is lazy-loaded only when a medication field is focused. Search is deterministic: case and diacritic folding, Arabic normalisation (alef and yeh forms, ta marbuta, tatweel, harakat) for any Arabic entries, prefix then token then bounded edit-distance matching, a debounce of about 120 ms and at most 8 results. Nothing leaves the device.
4. **Interaction:** the patient types, sees suggestions labelled with their source, and must explicitly pick one, or keep their own text ("Use what I typed"). Picking a match confirms the name, and strength and form are shown separately. Dose and schedule remain the patient's own input. The app warns about duplicates by normalised ingredient or name.
5. **OCR:** extracted text is shown as extracted. Catalog matches appear as "Possible match" and replace nothing until the patient confirms.
6. **Egyptian brand names:** add these only from a source with proven permission (EDA extract or licence), and record provenance per record.

## Decisions needed from the owner

- **D1:** Approve contacting the EDA, or a source with documented EDA permission, for Egyptian brand and Arabic names. Otherwise the catalog is English generic names plus free manual entry.
- **D2:** Approve downloading `RxNorm_full_prescribe_12072026.zip` from nlm.nih.gov (its size is not published; the download will be checked against the MD5 listed on the NLM page) and committing the derived JSON index, size-capped, with NLM attribution.

Sources: [RxNorm files](https://www.nlm.nih.gov/research/umls/rxnorm/docs/rxnormfiles.html), [RxNorm terms of service](https://www.nlm.nih.gov/research/umls/rxnorm/docs/termsofservice.html), [EDA formulary PDFs](https://www.edaegypt.gov.eg/), [free757/egyptian-drug-database](https://github.com/free757/egyptian-drug-database), [abduallahJamal/eg-drugs](https://github.com/abduallahJamal/eg-drugs), [mahmagha/eda-viewer](https://github.com/mahmagha/eda-viewer), [WHO ATC/DDD](https://www.who.int/tools/atc-ddd-toolkit/methodology).

## Implementation (2026-12-12, `feat/medication-catalog`)

- **Source file:** `RxNorm_full_prescribe_12072026.zip`, 75,153,777 bytes, downloaded from download.nlm.nih.gov. The MD5 `39d54c59bc981c02b063b8f053d0bcc4` matched the value on the NLM page. The raw files are kept outside Git (`.data/`, excluded).
- **Build:** `node tools/catalog/build-medication-index.mjs --fetch-wikidata`, then `--rrf <dir> --zip <zip>`. Passing `--zip` makes the build verify the MD5. Output is deterministic; a rebuild was byte-identical.
- **Index:** `frontend/public/catalog/medications.v1.json`, 1.42 MB raw and about 300 KB gzip, lazy-loaded on first focus of a medication field. It is not part of the JS bundle.
  - 5,904 ingredients and 12,140 clinical drugs (strength and dose form kept as separate structured fields). RxNorm sources only (SAB=RXNORM), with suppressed and branded concepts excluded.
  - 894 WHO INN English mappings from Wikidata P2275, of which 71 differ from the US name (for example paracetamol/acetaminophen, salbutamol/albuterol, glibenclamide/glyburide). Epinephrine/adrenaline is **not** mapped because Wikidata has no P2275 for it.
  - Arabic: 23 official WHO INN Arabic names (P2275). 1,651 further Arabic names are Wikidata labels and are shown to the patient as "Arabic name unverified". Arabic aliases are excluded because they mix in brand names.
- **Search:** `frontend/src/medication-search.js` runs entirely on the device: Arabic normalisation, prefix then token-prefix matching, then bounded typo tolerance limited to the same first letter. Nothing is auto-selected, "use as typed" is always offered, and dose and schedule are never prefilled.
- **Privacy:** the private profile stores `rxcui`, `catalogSource` and `catalogKind`. `emergency-mapping.js` publishes only `name`, `dose` and `schedule`.
- **Attribution:** the NLM acknowledgement and Wikidata CC0 credit are shown in the app's medication field note, read from the index metadata.
- **Not covered:** Egyptian brand names (D1), OCR medication extraction (OCR reads lab values only; backlog BL-02), and adrenaline/epinephrine and other INN pairs missing from Wikidata.
- **Updates:** RxNorm publishes monthly. To update, re-download, verify the MD5, rebuild and review the diff.
