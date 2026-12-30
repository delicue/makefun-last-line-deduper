# Last-Line Deduper

Node.js 22 program that keeps the last occurrence of every distinct input line and writes those lines in the order of those last occurrences.

## Run

```bash
node main.ts
```

The process lists `/input`, reads the single `.in` file, and writes `/output/<id>.out` with the same `<id>`. Only Node.js built-in modules are used.

## Method

- A one-line file is copied straight through.
- Otherwise the raw bytes are indexed by LF, then walked from the last line to the first.
- Lines of 1–3 bytes are remembered in exact lookup tables. Longer lines use an open-addressing table of `(start, length, hash)` and are accepted only after a full byte compare.
- Kept slices are copied once into a single output buffer.

Comparison is byte-exact: no trimming, case-folding, Unicode normalization, or BOM stripping. Lines end only at `0x0A`.
