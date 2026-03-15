# Offline evaluation report

Generated: 2026-11-29T06:57:08.376Z
Prompt version: `rag-v2-2026-11-29` · Catalogue size: 24 · Fixtures: 7

No network calls or API key are used. The generator is mocked with a deterministic
top-k selector so retrieval, grounding and schema validation can be measured offline.

## Aggregate metrics

| Metric | Result | What it measures |
| --- | --- | --- |
| Recall@8 | 1.000 | Share of expected products present in the retrieved candidate set |
| Mean reciprocal rank | 0.929 | How highly the first relevant product is ranked |
| Groundedness rate | 1.000 | Selected ids that exist in the retrieved candidate set |
| Schema validity rate | 1.000 | Mock output passing `validateSelection` |
| Determinism rate | 1.000 | Identical candidates for identical inputs |
| Negative validation | PASS | Invented product id is rejected |

## Per-fixture results

| Fixture | Expected | Hits | Recall@8 | RR | Grounded | Schema | Stable |
| --- | ---: | ---: | ---: | ---: | :---: | :---: | :---: |
| oily-acne-skincare | 3 | 3 | 1.000 | 1.000 | yes | yes | yes |
| dry-dullness-serum | 2 | 2 | 1.000 | 1.000 | yes | yes | yes |
| pigmentation-sunscreen | 2 | 2 | 1.000 | 0.500 | yes | yes | yes |
| hairfall-care | 2 | 2 | 1.000 | 1.000 | yes | yes | yes |
| frizz-haircare | 3 | 3 | 1.000 | 1.000 | yes | yes | yes |
| matte-lipstick | 2 | 2 | 1.000 | 1.000 | yes | yes | yes |
| budget-constrained | 1 | 1 | 1.000 | 1.000 | yes | yes | yes |

## Interpretation

- Retrieval is a lexical/hard-filter scorer, not an embedding model. It is fast,
  explainable and deterministic, but it will miss queries that need deep synonyms.
- Groundedness and schema checks are independent of the model: even a bad generation
  cannot introduce a product, price or URL that is absent from the catalogue.
- The live pipeline adds one repair attempt when validation fails; this harness tests
  the validator directly because the generator is mocked.

## Top candidates (first five) by fixture

- **oily-acne-skincare**: minimalist-niacinamide-10, minimalist-salicylic-acid-2, minimalist-retinol-03, plum-green-tea-moisturizer, mamaearth-vitamin-c-serum
- **dry-dullness-serum**: mamaearth-aqua-glow-serum, minimalist-hyaluronic-acid, nykaa-skin-hero-serum, mamaearth-vitamin-c-serum, minimalist-vitamin-c-10
- **pigmentation-sunscreen**: minimalist-vitamin-c-10, mamaearth-vitamin-c-sunscreen, minimalist-spf-50, mamaearth-ubtan-face-wash, mamaearth-vitamin-c-serum
- **hairfall-care**: mamaearth-onion-shampoo, mamaearth-onion-hair-oil, nykaa-argan-hair-serum, plum-argan-hair-serum, plum-coconut-hair-mask
- **frizz-haircare**: nykaa-argan-hair-serum, plum-argan-hair-serum, plum-coconut-hair-mask, mamaearth-onion-shampoo, mamaearth-onion-hair-oil
- **matte-lipstick**: nykaa-so-matte-lipstick, lakme-shine-line-eyeliner, sugar-matte-crayon, nykaa-glow-primer, lakme-perfect-radiance-foundation
- **budget-constrained**: mamaearth-aqua-glow-serum, nykaa-skin-hero-serum, minimalist-hyaluronic-acid, mamaearth-ubtan-face-wash, plum-green-tea-moisturizer
