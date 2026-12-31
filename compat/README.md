# Reproduce the parser comparisons

## Workbench · 256 deterministic public cases

The Workbench, matrix.cjs and the CI check run the same code. Use Node 24 from the repository root. The normal run is offline.

    node matrix.cjs --case sap-en-512
    node matrix.cjs --case sap-ru-512
    node matrix.cjs --case sap-pair-1
    node matrix.cjs --json
    node matrix.cjs --check

| Example | Result and interpretation |
| --- | --- |
| sap-en-512 | 512 ASCII a characters (U+0061). Both beta parsers refuse with uris.memo-too-long. |
| sap-ru-512 | 256 Cyrillic а characters (U+0430). Same UTF-8 size. All four return the same fields. |
| sap-emoji-512 | 128 globe symbols, 256 UTF-16 units. All four agree. |
| sap-en-511 | Shorten the ASCII sample by one byte. All four agree. |
| sap-pair-1 | The request has two recipients. Beta 361 returns one target. Beta 362 returns uris.multiple-payments. |

The Zingo code compares JavaScript string length (UTF-16 code units) with 511 after decoding. Its encoded-length check allows these examples. The Prism and Rust decoders compare actual memo bytes. This explains the observed cases without assuming what a complete wallet would do. Both testnet receiver types repeat the ASCII difference. Two receiver types times four index choices account for all eight version changes. These input families deliberately exercise boundaries. Counts cannot estimate real-world failure rates.

### Pinned sources

- [Zingo Mobile beta tag 3.1.0-361](https://github.com/zingolabs/zingo-mobile/blob/90f184d85a5f60c0c76c86c5390eb68f700ba5dc/app/uris/parseZcashURI.ts) is stored in zingo/previous.ts.
- [Zingo Mobile beta tag 3.1.1-362](https://github.com/zingolabs/zingo-mobile/blob/d921891d3e4472f3bb8e5192221b8ca835ba0b3c/app/uris/parseZcashURI.ts) is stored in zingo/parseZcashURI.ts. This file matches the earlier six-case replay snapshot byte for byte.
- The labels use tag names. Both runs share the target class, field enum, URI scheme, 511-unit constant and pinned JS dependencies. Only the URI parser code varies. The browser bridge in zingo/bridge.ts accepts the three public testnet fixture addresses, without invoking the native validator. The newer multi-payment refusal is consistent with the parser's single-recipient policy.
- Reference support is bounded by Prism's checkout profile. The generator requires both reference parsers to accept and agree on all fields before scoring the Zingo comparisons. Amount comparison converts Zingo's numeric value back to the nearest zatoshi on these small, fixed inputs. A match covers decoded fields only. No scanner, application UI, cryptographic transaction or chain-level settlement is inferred.

### Changing the baseline

CI compares a SHA-256 digest over case IDs, public input hashes, sizes and outcomes, plus a readable list of every outlier in baseline.json. Check changes with `node matrix.cjs --json`. After reviewing intended changes, update with `node matrix.cjs --write` and review the diff. Unexpected differences must fail CI. Rebuild the committed bundle only when changing the parsers or adapters. Run the following in compat/zingo.

    npm ci --ignore-scripts --no-fund --no-audit
    node bundle.cjs --check
    npm test

Use `node bundle.cjs` without the check flag to regenerate vendor/zingo.js and its notices. Sources come from Zingo Mobile under MIT. Browser dependencies include js-base64, url-parse, querystringify and requires-port. All relevant notices ship in vendor/ZINGO-NOTICES.txt.

### Reporting a regression

Record the exact checked-out revision (`git rev-parse HEAD`) and Node version (`node --version`). Reproduce the case before changing the baseline:

1. Run `node matrix.cjs --check` from the repository root. If it fails, save the output from `node matrix.cjs --json` and identify the changed case IDs.
2. Run `node matrix.cjs --case <case-id>` for each affected public fixture. Compare the decoded fields and parser outcomes, not just the aggregate match count.
3. Run `node release-check.cjs 362 --markdown` and `node release-check.cjs 362 --require-all --markdown` separately. Exit status 1 means the selected policy blocked the candidate; status 2 means the check could not run. Do not interpret either as a successful release.
4. Classify the difference as a changed or missing payment, an explicit refusal, or an unexpected outcome. Compare it with the pinned parser source before deciding whether to update the baseline.

Copy this checklist into a GitHub issue or pull request when reporting a new discrepancy:

| Field | What to record |
| --- | --- |
| Revision and runtime | Full commit SHA and Node version |
| Public case ID | For example, `sap-pair-1` |
| Expected outcome | Decoded payment count and relevant fields, or expected refusal |
| Actual outcome | Parser build, result and relevant changed fields |
| Release effect | Integrity and strict decisions, including exit statuses |
| Reproduction | Exact command and output for the public fixture |

Use the bundled public testnet fixtures. Do not attach private invoices, real recipient addresses, wallet secrets, or personal memo text. A reproducible parser difference is not evidence of a signed transaction or a device-wallet failure.

This reporting guide was added with AI assistance at the project owner's request.

## Six-case wallet evidence

These are separate sources of evidence. There were **zero device wallet runs** and no transactions. The Wallets screen uses a checked-in snapshot. Opening a column link is optional and leaves the local app.

### 1. Zingo Mobile 3.1.1 · isolated parser replay

We took [parseZcashURI.ts](https://github.com/zingolabs/zingo-mobile/blob/fc860c3e269716f7a8a06db39e3a35a95b71d68a/app/uris/parseZcashURI.ts), its target class and field enum from revision fc860c3e269716f7a8a06db39e3a35a95b71d68a under the [upstream MIT license](zingo/LICENSE). The parser source is unchanged. Node and esbuild replace the app imports with two small adapters. state.ts supplies the enum, error shape, zcash scheme and upstream 511 memo limit. utils.ts accepts only addresses in the current Prism-verified fixture. This bypasses native address checks. No mobile app, React Native bridge, QR scanner, signing step or network is tested here.

Reproduce from the repository root on Node 24. The optional locked tool installation requires npm access or a primed cache.

    cd compat/zingo
    npm ci --ignore-scripts --no-audit --no-fund
    npm test

The script compares its output with [results.json](zingo/results.json). Matches require a single target, matching address, amount converted back to integer zatoshis for these fixtures, memo, label and message. A refusal means the parser returned an error. It can be an intentional wallet safety policy.

| Case | Parser result |
| --- | --- |
| 01 Unified Address | Matches |
| 02 Two recipients | uris.multiple-payments |
| 05 One zatoshi | Matches |
| 07 Sparse indices | uris.multiple-payments |
| 09 512-byte ASCII memo | uris.memo-too-long |
| 12 Encoded wallet message | Matches |

Case 09 is useful for regression testing. Prism and zip321 0.8.0 accept the 512-byte text memo. This Zingo source checks the decoded string against 511. The result describes this ASCII input only.

### 2. Zodl · documented policy

[Android 3.22.0 build 4021, MOB-1341](https://github.com/zodl-inc/zodl-android/blob/6827db946197a4ba8e9a475c5a8602dd13894bca/CHANGELOG.md) and [iOS 3.7.2 build 1, MOB-1348](https://github.com/zodl-inc/zodl-ios/blob/1a5922ae65fef434c1a575e5b8c4eac542006ce9/CHANGELOG.md) document refusal of multi-payment requests. The matrix applies that rule to cases 02 and 07 only. Other cells and all Unstoppable cells remain unverified. The entries do not claim testnet availability.

### 3. Local observations

Use only a wallet build with testnet enabled and the [public fixtures](../examples/wallet-kit/README.md). Stop at preview. Never pay. Record the version and OS, case, and observed result. The date is UTC. Nothing is persisted across page reloads. Export JSON before closing. Imports append up to 100 total observations and cannot replace the evidence above. Anyone can edit a JSON file. Treat these rows as self-reported.
