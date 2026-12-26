# Invoice Replay Lab

A synthetic Knolo V5 pack for agents reviewing spreadsheet imports. The key question is whether two rows describe a repeated import or two independent events that happen to share a supplier reference. Suppress one too early and a late correction can leave a false balance.

## Try the two hidden errors

[Open the synthetic Google Sheet](https://docs.google.com/spreadsheets/d/1oB9jYQfrXSXhorh-i30ukBziL4YQfX789hSSbd3u4QI/edit) and use **File > Make a copy**. Change F12 to 120. The net gap drops to zero, but two rows still differ from their source by $25 each. Set F13 to 200 and F14 to 50 to clear both differences.

Run `node offsets.mjs` for the same pair of errors in integer cents. The comparator requires a unique source line ID for each occurrence, separate from the event ID. It matches lines regardless of order, reports missing and changed records, and measures offsetting amount changes within each currency. A zero net cannot clear individual changes. The spreadsheet illustrates a fixed set of USD rows. The executable examples cover additional cases.

Run `node stress.mjs` for all 1,260 distinct orders of seven rows (two repeated pairs). Each order must hold the three conflicting versions of A/77, count B/77 once, preserve a single EUR credit, and isolate the invalid row. The test checks each row's status as well as the totals.

A second independent [print roller scheduling pack](maintenance/README.md) uses the same local tools. The root test command runs both packs.

## Reproduce (Node 22 or 24, npm)
    npm ci --ignore-scripts --no-audit --no-fund
    npm test
    node rebuild.mjs

After installation the tests run locally. The last command builds a separate image in a fresh temporary directory from rules/ alone, with memory, skills and transcripts disabled. Compare its state root with the published pin. Use the shipped image for the byte-bound receipt.

## Try the late correction
Read reconcile.mjs as a runnable example. Columns are source, immutable event ID, supplier, reference, type, currency and unsigned minor units, all strings. Only structurally valid rows enter grouping. Validate currencies against your own allowlist before use. In this synthetic interface a malformed row is isolated as invalid.

Two identical A/77 rows of 1200 give one clean row and one replay. Append a valid A/77 of 1250 and all three become conflicts. B/77 stays independent of the event conflict. A separate supplier-key check catches possible double billing across distinct events. The reference function returns one disposition per input position and clean subtotals as BigInt. Preserve original row order for tracing. Resolve invalid, conflict and review rows before using totals. This is a teaching fixture, not a payment system.

## Check an export against independent totals (R4)

Run `node reconcile.mjs --demo` for an eight-row example. Three conflicting versions account for 3650 USD minor units and two review rows account for 2400. That explains all 6050 imported USD units with zero clean USD. Two EUR credit entries total -400 before replay suppression and -200 after. One invalid row counts toward the eight but contributes no amount.

```js
import { tieOut } from './reconcile.mjs'
const row = ['A','77','V1','007','invoice','USD','1200']
const result = tieOut([row, row], {rowCount: 2, raw: {USD: '2400'}})
console.log(result.currencies.USD.clean) // '1200'
console.log(result.trace[1]) // row 2, replay, USD, '1200'
```

Supply independent source controls when available. Count every input row. Sum all structurally valid signed amounts before deduplication by currency, including zero-net currencies. Pass exact decimal integer strings in minor units. A mismatched count, currency set or amount throws. Without controls, `controlsChecked` is false. Trace positions start at one and omit supplier and event identifiers.

Matching totals cannot detect offsetting errors. Inspect invalid, conflicting and review rows even if controls match. The totals are diagnostic only. The receipt verifies the rule lookup independently of this computation.

## Portable evidence
    npx --no-install knolo receipt verify receipt.json --pack files.v5
    npx --no-install knolo receipt cite receipt.json --pack files.v5

The archived query is "import replay". Expected outputs are verify.txt and cite.json. test.mjs mounts the pinned image through @knolo/mcp over stdio, checks four rule lookups and a zero-hit control, exports, verifies and cites each fresh receipt, and requires rejection of a one-byte image mutation. New receipt IDs vary. Verification checks integrity and replay, not the truth of a rule or the correctness of an accounting decision.

SHA-256: a2cda8c3aa1d59134c2b1012de688eadbd3fc0683f949b06fd2ae16d669a4f30

State root: sha256-e71ad8d67cd27448436e186a257dc92ffec69e715fffd1864906581340ca9226

Apache-2.0. Original synthetic data and AI-assisted implementation for Knolo challenge #294, Lane 3. No client data.

## Case-to-receipt binding (both packs)

Run `node case-evidence.mjs` after dependency installation. The test generates ten real receipts (four rule queries and one empty-result control per pack), verifies and cites them with the published CLI and then checks the caller's fixed expected pack pin, exact query, principal, authorization, object IDs and returned spans. Each of the 40 ordered same-pack wrong-case swaps is rejected even though each source receipt independently verified. Ten cross-pack verifications fail. Two missing, two truncated and two changed-image inputs also fail. The original image bytes and rules are unchanged. This is intentionally a narrow synthetic case contract, not a general semantic evaluator or proof of business correctness. It does not test concurrent MCP requests. Run `npm test` for the prior business-decision regressions as well as these new checks.
