# Prism 4.0 · ZIP 321 compatibility lab

**Zcash Build Weekend 2026 · VI — Developer Tools & Infrastructure · MIT**

Offline review build. No sponsor challenge claimed. Open index.html locally.

Can a valid Zcash link still be wrong for a checkout? Yes. A donation link can omit its amount, a fixed-price order needs a price, and two perfectly valid requests can send money to different recipients. Prism helps developers tell these cases apart before shipping a QR.

**Quick review** · Open [index.html](index.html) locally. Select **Inspect this split** to see a 0.05 TAZ invoice turn into two payments of 0.04 and 0.01. The total still matches. Open **Lab** and click **Amount left open**, then **Memo on transparent output**. Look at the two different outcomes. Choose **Unified Address** to see its receivers and download a test QR. [Watch the walkthrough](demo.mp4).

![Prism shows the same invoice total split across two addresses](examples/home.png)

## 1. Team

Masud Abdullazhanov — solo entrant and project lead. The development disclosure below describes the AI work.

## 2. Who uses Prism?

Wallet developers can run twelve offline compatibility cases, inspect a custom link and take test QR images into their own testnet builds. Each case compares a JavaScript checkout policy with the actual Rust parser compiled into the client. The suite labels describe **parser results**, never simulated wallet results.

Checkout developers can compare a trusted test invoice with the PNG or link their product actually displays. They can reproduce the check in CI, including a case where just one zatoshi changes. A report identifies which payment and field changed without copying raw payment details into an issue tracker.

### What changed in 4.0

- **Home** links an animated payment diagram to the inspector. Band widths use the amount share with a minimum visible stroke. Beyond four outputs the diagram groups the remainder after the first three. Inspect the full list below it. Pause the motion or enable reduced motion in the OS.
- **Scan QR** on Home or Lab reads a code into a custom test. In the inspector it compares against the current invoice. Camera permission is optional. Chrome may require a secure context. A PNG or JPEG also works. Live decoding was exercised with a virtual QR feed and a denied-permission fallback. Physical camera behavior is unverified.
- **Privacy scanner** flags possible emails, phone numbers and invisible characters, and shows which text fields are readable. It distinguishes a transparent output from a Unified Address with a transparent fallback. Pattern matching can miss sensitive data or produce false alarms. Review all fields before sharing.
- **Wallets** separates an actual parser replay, release-note policies and your session observations. See [method, sources and limits](compat/README.md). The pinned Zingo parser rejected a 512-byte ASCII memo accepted by both lab parsers. A parser refusal does not establish what a device displays.
- **Developers** includes an executable mismatch example. See the [SDK](SDK.md) and [local donation page](examples/donation.html). Run `npm pack --offline --ignore-scripts` in this checkout to create the installable archive. The package is private and unpublished.
- **Interface** includes light and dark themes and English, Russian, Kazakh and Kyrgyz controls. Some help, protocol diagnostics and developer text remain in English. Translations need native-speaker review.

## 3. Zcash integration

Prism implements a bounded [ZIP 321](https://zips.z.cash/zip-0321) profile for native Zcash on **testnet**. TAZ denotes test coins. All sample addresses are public examples. Never send funds to them.

- **Decode twice.** [zip321 0.8.0](https://docs.rs/zip321/0.8.0/zip321/) reads the full URI in WebAssembly. A separate JavaScript parser groups the parameters. Prism checks that both agree on indices, addresses, integer values, memo bytes, labels and messages before allowing a checkout pass. For Unified Addresses the JS parser shares the Rust address decoder. The two checks are independent at the URI layer only.
- **Inspect Unified Addresses.** [zcash_address 0.12.0](https://docs.rs/zcash_address/0.12.0/zcash_address/) decodes ZIP 316 and identifies known Orchard, Sapling and transparent receivers. A list of available receivers cannot tell which one a wallet will select. The fixture generator in reference/examples/fixture.rs re-encodes the public example from the crate's Unified Address documentation for testnet.
- **Build** one payment. Sapling addresses use Bech32 with a 43-byte payload. Transparent P2PKH and P2SH use Base58Check. The testnet encodings follow [librustzcash constants](https://github.com/zcash/librustzcash/blob/main/components/zcash_protocol/src/constants/testnet.rs). Prism rejects a memo on a transparent payment.
- **Encode** amounts in integer zatoshis using BigInt. One coin is 100,000,000 zatoshis. Text memos use up to 512 UTF-8 bytes encoded in unpadded Base64URL. Wallet labels and messages use percent encoding. A separate decoder must recover the exact generated URI from the QR pixels before export.
- **Inspect** one or more payments. The parser groups fields by index, handles noncontiguous indices and treats the path address like the unindexed address parameter. It checks each checksum, required amount and combined total. Duplicate fields or unsupported parameters stop verification.
- **Compare** the normalized amount, address, memo, label and message per index. Query order and decimal formatting do not change the result. The comparison pairs exact payments once each, so renumbering and permutations preserve multiplicity. The report lists moves separately. If several fields differ, the pairing is only a description of differences, never proof of intent. The browser shows all candidate payments, original values and total difference. The CLI can also compare two multi-payment requests.

Zcash defines transaction and shielding rules. Prism checks instructions before any transaction exists. It never talks to a wallet or node, signs, sends or confirms a payment. There is no simulated settlement. The quick scenarios change a local copy of the draft to illustrate real parser results.

### Read the result

| Lab label | Meaning |
|---|---|
| Agree | Both accept and the compared payment fields match. The invoice still needs a separate comparison. |
| Policy | Rust accepts, but Prism blocks the URI under its narrower checkout rules. |
| Reject | Neither accepts the input. This is not a general proof of invalidity outside the supported versions. |
| Review | Only Prism accepts, or parsed fields differ. Checkout verification stops. |

The [six-image wallet kit](examples/wallet-kit/README.md) includes the expected decoded fields and a blank observation sheet. Run `node examples/kit.cjs` to recreate the images and reset the sheet, saving any observations elsewhere first. Compare the [recorded suite results](examples/results.json) with the output from your checkout.

The fixed suite exports case names and outcomes. It never exports pasted links. A passing negative case means the expected rejection occurred.

## 4. Installation

Extract the archive. Everything needed for the app, CLI and core tests is bundled. No account, server, API keys or package installation required. Tested with Chrome on macOS and Node.js 24. Use Node.js 22+ for the CLI.

## 5. Run the project

Open index.html directly in Chrome. Optional single-file build from the repository root using a POSIX shell:

    node standalone.js > Prism.html

Run the lab outside a browser. Expected output is 12 passing cases with a zero exit status. This JSON contains only built-in tests.

    node check.js --suite

For a release check, provide the trusted link on standard input and the candidate PNG as a file. Try both fixtures.

    node check.js --png examples/match.png < examples/expected.txt
    node check.js --png examples/extra.png < examples/expected.txt

The first exits 0. The second **intentionally exits 1** and reports one extra payment at index 1. Use an independently trusted invoice as the expected input. Generating both inputs from the same checkout can hide a checkout bug.

For text-only checks, pipe one URI to validate it or two newline-separated URIs to compare. Valid single-input checks report compared=false. A mismatch exits 1, invalid or unsupported data exits 2.

    node check.js < examples/expected.txt
    cat examples/expected.txt examples/expected.txt | node check.js

### GitHub Actions

The repository root is a reusable composite action, with an example in [.github/workflows/test.yml](.github/workflows/test.yml). After checkout and Node 24 setup, add this step inside the Prism repository. To reuse it elsewhere replace ./ with the published action repository pinned to its full reviewed commit. Only run on trusted test artifacts.

    - uses: ./
      with:
        expected: examples/expected.txt
        image: examples/match.png

The workflow also checks that the extra payment returns exactly 1. The CLI commands were exercised locally. See the Actions tab for hosted workflow results.

## 6. Tests and demo

    node --test test.js v4.test.js

Expect **62 passing tests**. These cover both supported published ZIP 321 examples, the unsupported custom-asset example, all ten published invalid examples, address checks, the 512-byte boundary, Unicode, sparse indices, report contents and real PNG files. Recreate fixtures with node examples/generate.js.

The optional browser test uses installed Google Chrome. Run in a temporary checkout with npm access for the test dependency.

    npm install --no-save --package-lock=false --ignore-scripts playwright-core@1.56.1
    node browser-test.cjs

The test blocks HTTP requests from the page, exercises image download and import, compares an extra-payment fixture, checks a JSON export and verifies layout width at 375 pixels.

The optional [Zingo parser replay](compat/README.md) runs separately from the 62 offline tests. Its dependency lockfile is under compat/zingo.

### Reproduce the demo

1. From Home open the split example and inspect both recipients. Try the privacy example and find the example email. In the lab compare **Amount left open** with **Memo on transparent output**. Rust accepts the first. Both reject the second.
2. Open **Two recipients**. Check both decoded outputs and the total of 124.245 TAZ. Select **Unified Address** and check the three receiver badges.
3. **Open in inspector**. Enter 0.01 TAZ and a short Unicode memo. Download the PNG, select **Compare QR or link** and reimport the file. Expect a match.
4. Click **Reindex**. Payment #0 moves to #7 with no change in value or recipient. Try **+1 zatoshi** and **Extra payment**. Both must fail with the changed fields identified.
5. Save the report and verify that no recipient or memo appears. In the CLI try both PNG fixtures. No funds are needed.
6. Open Wallets and inspect case 09. Run the Developers sample and open examples/donation.html. Switch from Original QR to Split QR to see the release blocked.

## 7. Privacy, trust and limits

- **Sharing** exposes the unencrypted URI, amount, recipient and memo to anyone with the QR or link. Shielding on chain does not protect the request itself. A transparent output exposes the destination and amount on chain.
- **Local processing** uses no external APIs, telemetry or app-managed persistent storage. The browser, extensions, clipboard, downloaded files, terminal history and screen captures can expose data. Clear all cannot erase those. Reports reveal counts, indices, network and change categories. They provide no signature or proof.
- **Address validation** checks format and checksum only. It cannot prove ownership, spendability, curve-point validity or invoice authenticity. No live wallet, node or transaction tests were performed. Some wallets may interpret batch requests differently.
- **Profile** accepts lowercase testnet Sapling and utest1 Unified Addresses with recognized shielded receivers, plus testnet transparent addresses. Sprout, mainnet, custom assets, binary memos, unknown extensions, zero or missing amounts and some text controls are unsupported. Limits include 16 integer digits, eight decimal places, 21 million TAZ total and 4,096 URI characters. Some otherwise valid ZIP 321 links therefore fail. Dense codes may exceed QR capacity or fail readback.
- **Images** should be trusted single-code files up to 5 MB and 8 megapixels. Browser decoding precedes the pixel limit. Use PNG or JPEG in Chrome, non-interlaced PNG in the CLI. A multi-code or blurry image can give misleading results. Use only test data.

## 8. Sources, licenses and AI

The first prototype and three revisions were created during the December 19 session. The first two iterations focused on invoice comparison. After seeing a related ZecGuard post in the event group, we focused the third iteration on reproducible parser compatibility checks. The fourth iteration adds the wallet evidence, user interface, camera, scanner, SDK and demonstration. No ZecGuard code was used. No pre-existing team project was imported. Masud requested the project, provided the entrant name and requested successive improvements. OpenAI Codex selected the concept, wrote the implementation, tests and documentation, and produced the demo from browser captures with synthetic speech and captions. No manual implementation or independent review by the entrant is claimed.

The separate Zingo replay includes [MIT-licensed upstream code and local test adapters](compat/README.md). It is excluded from the browser and SDK bundles.

The bundled Rust module comes from the adapter in reference/src/lib.rs. It has no host imports and uses a bounded input buffer. WebAssembly must be enabled. The checked-in artifact works offline. See [Rust licenses](vendor/RUST-NOTICES.txt) and [locked versions](reference/Cargo.lock). To rebuild with Rust 1.93.0 installed and registry access available, run from the repo root:

    rustup target add wasm32-unknown-unknown
    RUSTFLAGS="--remap-path-prefix=$HOME=/build" cargo build --locked --release --target wasm32-unknown-unknown --manifest-path reference/Cargo.toml
    node reference/pack.cjs
    cargo run --locked --manifest-path reference/Cargo.toml --example fixture
    node --test test.js v4.test.js

The last Cargo command prints the testnet fixture used in suite.js. The lockfile pins the exact build, including document-features 0.2.8, for which Cargo warns of future compiler incompatibility. The project uses the checked versions and does not claim full support for newer ZIP revisions.

The [ZIP 321 examples](examples/zip321.json) come from the MIT-licensed specification by Kris Nuttycombe and Daira-Emma Hopwood. Formatting line wraps have been removed. Licenses are included in examples/ and vendor/. Bundled libraries include [@scure/base](https://github.com/paulmillr/scure-base), [@noble/hashes](https://github.com/paulmillr/noble-hashes), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) and [pngjs](https://github.com/pngjs/pngjs) under MIT, plus [jsQR](https://github.com/cozmo/jsQR) under Apache-2.0. Optional bundle rebuild in a disposable checkout:

    npm install --no-save --package-lock=false @scure/base@1.2.6 @noble/hashes@1.8.0 qrcode-generator@2.0.4 jsqr@1.4.0 pngjs@7.0.0 esbuild@0.25.12
    npx --no-install esbuild vendor/deps.js --bundle --global-name=Lib --footer:js='if(typeof module!=="undefined") module.exports=Lib;' --outfile=vendor/lib.js
    npx --no-install esbuild node_modules/pngjs/lib/png-sync.js --platform=node --bundle --outfile=vendor/png.cjs

## 9. Review version

The review artifact is the exact commit selected in the event form. The narrated [demo](demo.mp4) includes captions and a [text transcript](examples/demo-transcript.txt). To check the repository URL and review revision in a local checkout, run the following commands.

    git remote get-url origin
    git rev-parse HEAD
