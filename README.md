# Invoice Replay Lab

A synthetic Knolo V5 pack for agents reviewing spreadsheet imports. The key question is whether two rows describe a repeated import or two independent events that happen to share a supplier reference. Suppress one too early and a late correction can leave a false balance.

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
