# Prism Lab · Release Guard for ZIP 321

**Zcash Build Weekend 2026 · VI — Developer Tools & Infrastructure · MIT**

[Watch the 1m 26s demo](https://t.me/zcashkz/595/1723) · [Local MP4](demo.mp4) · [English subtitles](examples/Prism-Lab.en.srt) · [Read the transcript](examples/demo-transcript.txt) · [Reproduce the findings](compat/README.md) · [Source](https://github.com/abdllzh/prism-zcash)

**Both Zingo parsers match 246 of 256 payment requests. Would you ship either build?** On eight two-payment requests, beta 361 returns only the first payment. Beta 362 refuses the whole request. Prism Lab compares the actual parser code offline and lets a wallet developer set a release policy.

**Try it in a minute.** Extract the source ZIP, open [index.html](index.html) in Chrome and select **Release Guard**. Click **Swap builds** to see a rollback blocked. Switch to **Strict** to require every case to match. Open **Release report** or click a case ID to inspect the payment request. No server, login, transaction or wallet is required.

![Release Guard compares the two parser versions and explains each exception](examples/release.png)

| Zingo Mobile beta | Matches | Partial results | Refusals | Integrity | Strict |
| --- | ---: | ---: | ---: | --- | --- |
| 3.1.0-361 | 246 | 8 | 2 | BLOCK | BLOCK |
| 3.1.1-362 | 246 | 0 | 10 | PASS | BLOCK |

**Integrity** blocks changed or incomplete payments and unexpected refusals. It allows explicit multi-payment refusals on the eight pairs and a memo-length refusal on the two 512-byte ASCII cases. **Strict** blocks all refusals too. A pass applies only to the selected policy and these two bundled revisions. [See the generated report and pinned source revisions](examples/release-362.md).

Counts apply to this deterministic fixture set only. A difference may be a deliberate policy. The two Zingo builds run locally with a simulated address check. No physical wallet behavior is claimed. No sponsor challenge or hosted app is claimed.

## 1. Team

Masud Abdullazhanov — solo entrant and project lead. The development disclosure below describes the AI work.

## 2. Who uses Prism?

Wallet developers use the workbench to test 256 generated cases. They can also run twelve separate hand-written examples under Fixtures, inspect a custom link and take test QR images into their own testnet builds. Each case compares a JavaScript checkout policy with the actual Rust parser compiled into the client. The suite labels describe **parser results**, never simulated wallet results.

Checkout developers can compare a trusted test invoice with the PNG or link their product actually displays. They can reproduce the check in CI, including a case where just one zatoshi changes. A report identifies which payment and field changed without copying raw payment details into an issue tracker.

### How the workbench works

![Prism Lab with the 512-byte Latin memo selected](examples/home.png)

1. The generator creates 200 memo cases, 32 amount cases, 16 labels with messages and eight two-payment requests. Each uses public testnet addresses. The two baseline decoders must agree before an input reaches the Zingo parsers.
2. The same URI runs through beta 361 and beta 362. Results compare payment count, address, amount, memo, label and message. “1 of 2” means the parser returned only one target. “Refused” means an explicit refusal. Neither describes a signed transaction.
3. Switch between Latin, Russian, Kazakh, Kyrgyz and emoji samples at fixed UTF-8 sizes. Each preset repeats a representative character and fills leftover bytes with ASCII. **Edit locally** supports your own text against the public Sapling example. Use test data. Custom inputs do not enter exports.
4. Use the four summary buttons to filter, then narrow by case group or ID. Selecting a row reloads the case. **View report** generates Markdown from that public fixture. **Export JSON** saves the full set of results, regardless of the current filter.

![Same two-recipient request, different responses from the two Zingo beta builds](examples/version.png)

### Additional developer tools

- **QR tools & privacy examples** at the bottom of Workbench links an animated payment diagram to the inspector. Band widths use the amount share with a minimum visible stroke. Beyond four outputs the diagram groups the remainder after the first three. Inspect the full list below it. Pause the motion or enable reduced motion in the OS.
- **Scan QR** on Workbench or Fixtures reads a code into a custom test. In the inspector it compares against the current invoice. Camera permission is optional. Chrome may require a secure context. A PNG or JPEG also works. Live decoding was exercised with a virtual QR feed and a denied-permission fallback. Physical camera behavior is unverified.
- **Privacy scanner** flags possible emails, phone numbers and invisible characters, and shows which text fields are readable. It distinguishes a transparent output from a Unified Address with a transparent fallback. Pattern matching can miss sensitive data or produce false alarms. Review all fields before sharing.
- **Wallets** separates an actual parser replay, release-note policies and your session observations. See [method, sources and limits](compat/README.md). The six-case Wallets table is a recorded subset. The Workbench runs the parsers afresh. A parser refusal does not establish what a device displays.
- **Developers** includes an executable mismatch example. See the [SDK](SDK.md) and [local donation page](examples/donation.html). Run `npm pack --offline --ignore-scripts` in this checkout to create the installable archive, then rename it to `prism-zcash.tgz`. The package is private and unpublished.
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

### Check a parser release

Run these commands individually in the project root. The candidate is the specified beta, compared with the other bundled build. An exit code of 0 means pass, 1 means blocked and 2 means invalid arguments or a check that could not run.

    node release-check.cjs 362                    # 0
    node release-check.cjs 361                    # 1
    node release-check.cjs 362 --require-all      # 1
    node release-check.cjs 362 --markdown
    node release-check.cjs 362 --json

### Inspect individual cases

Run from the project root. The first command prints the 256-case summary and outliers. The next two regenerate individual Markdown reports. The fourth checks all results against the committed baseline and exits nonzero on drift.

    node matrix.cjs
    node matrix.cjs --case sap-en-512
    node matrix.cjs --case sap-pair-1
    node matrix.cjs --check
    node matrix.cjs --json

Run the separate 12-case reference suite, including expected negative and policy cases. Expected exit status is zero.

    node check.js --suite

For a release check, provide the trusted link on standard input and the candidate PNG as a file. Try both fixtures.

    node check.js --png examples/match.png < examples/expected.txt
    node check.js --png examples/extra.png < examples/expected.txt

The first exits 0. The second **intentionally exits 1** and reports one extra payment at index 1. Use an independently trusted invoice as the expected input. Generating both inputs from the same checkout can hide a checkout bug.

For text-only checks, pipe one URI to validate it or two newline-separated URIs to compare. Valid single-input checks report compared=false. A mismatch exits 1, invalid or unsupported data exits 2.

    node check.js < examples/expected.txt
    cat examples/expected.txt examples/expected.txt | node check.js

### GitHub Actions

The [release action](release/action.yml) writes the decision and each exception to the GitHub job summary. After checkout and Node 24 setup, use this step in Prism. Set policy to `strict` for the all-match requirement. In another repository, use `abdllzh/prism-zcash/release@<reviewed-full-commit-sha>` with an actual pinned SHA. The action checks the two bundled parsers. It does not automatically discover a wallet in your repository.

    - uses: ./release
      with:
        candidate: '362'
        policy: integrity

The repository root is a separate reusable composite action, with an example in [.github/workflows/test.yml](.github/workflows/test.yml). After checkout and Node 24 setup, add this step inside the Prism repository. To reuse it elsewhere replace ./ with the published action repository pinned to its full reviewed commit. Only run on trusted test artifacts.

    - uses: ./
      with:
        expected: examples/expected.txt
        image: examples/match.png

The workflow checks the generated corpus, rebuilds both Zingo parsers from pinned sources, runs the separate six-case replay and checks that the extra payment returns exactly 1. The CLI commands were exercised locally. See the Actions tab for hosted workflow results.

## 6. Tests and demo

    npm test

Expect **82 passing tests**. These cover both supported published ZIP 321 examples, the unsupported custom-asset example, all ten published invalid examples, address checks, the 512-byte boundary, Unicode, sparse indices, report contents, real PNG files, both release policies, unexpected refusals and incomplete runs. Recreate fixtures with node examples/generate.js.

The optional browser test uses installed Google Chrome. Run in a temporary checkout with npm access for the test dependency.

    npm install --no-save --package-lock=false --ignore-scripts playwright-core@1.56.1
    node browser-test.cjs

The test blocks HTTP requests from the page, exercises image download and import, compares an extra-payment fixture, checks a JSON export and verifies layout width at 375 pixels.

The optional [Zingo parser replay](compat/README.md) runs separately from the offline tests. Its dependency lockfile is under compat/zingo.

### Reproduce the demo

1. Click **Run 256 cases** and **Differences**. With the 512 B English preset, both Zingo builds return `uris.memo-too-long`. Switch to Русский. Both accept. Return to English and select 511 B. All four agree.
2. Select **Version changes**. Choose the first two-payment sample. Check the older one-target output and newer whole-request refusal. **View report** and **Download Markdown**. Compare the result with `node matrix.cjs --case sap-pair-1`.
3. Open **Release Guard**. Select **Strict** and download the **Release report**. Compare it with `node release-check.cjs 362 --require-all --markdown`. Both builds have ten blocking cases. The command intentionally exits 1.
4. Optional control in **Fixtures**. Select 09 and 10. The two reference parsers accept 512 ASCII bytes and reject 513. The latter sits outside the 256-case corpus.
5. For the QR inspector, use the Sapling sample, download the PNG, open Compare and reimport it. Change one zatoshi to see the difference. No funds are needed.

## 7. Privacy, trust and limits

- **Sharing** exposes the unencrypted URI, amount, recipient and memo to anyone with the QR or link. Shielding on chain does not protect the request itself. A transparent output exposes the destination and amount on chain.
- **Local processing** uses no external APIs, telemetry or app-managed persistent storage. The browser, extensions, clipboard, downloaded files, terminal history and screen captures can expose data. Clear all cannot erase those. Reports reveal counts, indices, network and change categories. They provide no signature or proof.
- **Address validation** checks format and checksum only. It cannot prove ownership, spendability, curve-point validity or invoice authenticity. No live wallet, node or transaction tests were performed. Some wallets may interpret batch requests differently.
- **Profile** accepts lowercase testnet Sapling and utest1 Unified Addresses with recognized shielded receivers, plus testnet transparent addresses. Sprout, mainnet, custom assets, binary memos, unknown extensions, zero or missing amounts and some text controls are unsupported. Limits include 16 integer digits, eight decimal places, 21 million TAZ total and 4,096 URI characters. Some otherwise valid ZIP 321 links therefore fail. Dense codes may exceed QR capacity or fail readback.
- **Images** should be trusted single-code files up to 5 MB and 8 megapixels. Browser decoding precedes the pixel limit. Use PNG or JPEG in Chrome, non-interlaced PNG in the CLI. A multi-code or blurry image can give misleading results. Use only test data.

## 8. Sources, licenses and AI

The first prototype and three revisions were created during the December 19 session. The first two iterations focused on invoice comparison. After seeing a related ZecGuard post in the event group, we focused the third iteration on reproducible parser compatibility checks. The fourth iteration adds the wallet evidence, user interface, camera, scanner, SDK and demonstration. No ZecGuard code was used. No pre-existing team project was imported. Masud requested the project, provided the entrant name and requested successive improvements. OpenAI Codex selected the concept, wrote the implementation, tests and documentation, and produced the demo from browser captures with synthetic speech and captions. No manual implementation or independent review by the entrant is claimed.

Release Guard was developed on December 20 during Build Weekend. Masud requested the release upgrade and updated demo. Codex implemented the Release Guard interface, policies, CLI, GitHub Action, tests and documentation, and produced the revised video with the same synthetic voice. The browser, CLI and action share one decision function.

Version 5 was developed on December 20 during Build Weekend. Masud requested the shift to parser compatibility, version comparison and a new demo. Codex implemented the generator, replay harness, workbench, CI checks, tests and updated video. The demo combines browser captures with animated diagrams, pointer movements and English captions. Masud selected the shorter cut and the synthetic English voice. Codex generated the narration locally with [Kokoro-82M](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) using the af_heart voice. The terminal sequence displays a formatted excerpt of the actual local command output.

The browser and CLI include two [MIT-licensed Zingo parsers and local adapters](compat/README.md). The standalone six-case replay uses separate test glue. The SDK does not include these parsers. See [third-party notices](vendor/ZINGO-NOTICES.txt).

The bundled Rust module comes from the adapter in reference/src/lib.rs. It has no host imports and uses a bounded input buffer. WebAssembly must be enabled. The checked-in artifact works offline. See [Rust licenses](vendor/RUST-NOTICES.txt) and [locked versions](reference/Cargo.lock). To rebuild with Rust 1.93.0 installed and registry access available, run from the repo root:

    rustup target add wasm32-unknown-unknown
    RUSTFLAGS="--remap-path-prefix=$HOME=/build" cargo build --locked --release --target wasm32-unknown-unknown --manifest-path reference/Cargo.toml
    node reference/pack.cjs
    cargo run --locked --manifest-path reference/Cargo.toml --example fixture
    npm test

The last Cargo command prints the testnet fixture used in suite.js. The lockfile pins the exact build, including document-features 0.2.8, for which Cargo warns of future compiler incompatibility. The project uses the checked versions and does not claim full support for newer ZIP revisions.

The [ZIP 321 examples](examples/zip321.json) come from the MIT-licensed specification by Kris Nuttycombe and Daira-Emma Hopwood. Formatting line wraps have been removed. Licenses are included in examples/ and vendor/. Bundled libraries include [@scure/base](https://github.com/paulmillr/scure-base), [@noble/hashes](https://github.com/paulmillr/noble-hashes), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) and [pngjs](https://github.com/pngjs/pngjs) under MIT, plus [jsQR](https://github.com/cozmo/jsQR) under Apache-2.0. Optional bundle rebuild in a disposable checkout:

    npm install --no-save --package-lock=false @scure/base@1.2.6 @noble/hashes@1.8.0 qrcode-generator@2.0.4 jsqr@1.4.0 pngjs@7.0.0 esbuild@0.25.12
    npx --no-install esbuild vendor/deps.js --bundle --global-name=Lib --footer:js='if(typeof module!=="undefined") module.exports=Lib;' --outfile=vendor/lib.js
    npx --no-install esbuild node_modules/pngjs/lib/png-sync.js --platform=node --bundle --outfile=vendor/png.cjs

## 9. Review version

The review artifact is the exact commit selected in the event form. The narrated [demo](demo.mp4) includes captions and a [text transcript](examples/demo-transcript.txt). To check the repository URL and review revision in a local checkout, run the following commands.

    git remote get-url origin
    git rev-parse HEAD
