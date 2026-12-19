# Can the roller finish the next print job?

Roller R17 has used 940 of its 1,000 rotations before moving to press P2. The new press reads 5,035 against a baseline of 5,000. A host-only calculation would miss the earlier 940 rotations. The roller has 25 left.

The queue requests 16, 10 and 1. Accept the first job, then stop with 9 rotations remaining. Skipping the second job would violate queue order. A separate service date can stop the queue even sooner. These are fictional shop rules for testing an agent.

## Reproduce

Use Node 22 or 24. From the repository root run:

```sh
npm ci --ignore-scripts --no-audit --no-fund
cd maintenance
node plan.mjs
node test.mjs
node ../node_modules/@knolo/cli/bin/knolo.mjs receipt verify receipt.json --pack files.v5
node ../node_modules/@knolo/cli/bin/knolo.mjs receipt cite receipt.json --pack files.v5
```

The planner checks 330 combinations across eleven meter origins plus boundary and invalid-record cases. Jobs run on the stated UTC day. A service date excludes that entire day. Meter readings and work sizes use whole rotations. Missing history or an unordered queue holds all work. The first blocked job has zero-based index `accepted` when work remains.

The MCP test checks four rule searches, a no-result control, fresh export, verification, citation and rejection of an altered image. The saved query is `serial carryover`. [Verification](verify.txt) and [citation](cite.json) establish retrieval integrity. The scheduling decision is tested separately. Run `node rebuild.mjs` from this folder to build from the four rules alone in a fresh temporary directory. Use the shipped bytes for the archived receipt.

- Image SHA-256: 0f95c66ff96c13816b7da2ed1c9726e721ddbdcc58958424890ea6557cbb803f
- State root: sha256-8fe4778c3be1f532984af935b1f3a287b0fee51879043f14dcc31aa02bb77ef4

Original synthetic example produced and tested with AI assistance for Knolo #294. [Apache-2.0](../LICENSE).
