# Wallet evidence · six public testnet cases

These are separate sources of evidence. There were **zero device wallet runs** and no transactions. The Wallets screen uses a checked-in snapshot. Opening a column link is optional and leaves the local app.

## 1. Zingo Mobile 3.1.1 · isolated parser replay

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

## 2. Zodl · documented policy

[Android 3.22.0 build 4021, MOB-1341](https://github.com/zodl-inc/zodl-android/blob/6827db946197a4ba8e9a475c5a8602dd13894bca/CHANGELOG.md) and [iOS 3.7.2 build 1, MOB-1348](https://github.com/zodl-inc/zodl-ios/blob/1a5922ae65fef434c1a575e5b8c4eac542006ce9/CHANGELOG.md) document refusal of multi-payment requests. The matrix applies that rule to cases 02 and 07 only. Other cells and all Unstoppable cells remain unverified. The entries do not claim testnet availability.

## 3. Local observations

Use only a wallet build with testnet enabled and the [public fixtures](../examples/wallet-kit/README.md). Stop at preview. Never pay. Record the version and OS, case, and observed result. The date is UTC. Nothing is persisted across page reloads. Export JSON before closing. Imports append up to 100 total observations and cannot replace the evidence above. Anyone can edit a JSON file. Treat these rows as self-reported.
