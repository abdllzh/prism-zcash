# Prism Lab 6.0 · ZIP 321 release review

**PASS** for Zingo Mobile beta 3.1.1-362 under the integrity policy.
256 public testnet requests. 8 outcomes changed between builds. 0 candidate results block this policy.

| Parser | Match | Partial or changed | Allowed refusal types | Unexpected refusals | Decision |
| --- | ---: | ---: | ---: | ---: | --- |
| 3.1.0-361 | 246 | 8 | 2 | 0 | BLOCK |
| 3.1.1-362 | 246 | 0 | 10 | 0 | PASS |

Integrity blocks incomplete or changed fields and unexpected refusals. Only explicit multi-payment refusals on the eight pairs and memo-too-long on the two 512-byte ASCII cases are allowed. Strict mode also blocks those refusals.

## Reproduce with Node 24

    node release-check.cjs 362
    node release-check.cjs 362 --json

Exit 0 means the selected policy passed. Exit 1 blocks the release. Exit 2 means the check could not run.

## Cases to review

| Public case | Before · 361 | Candidate · 362 | Reproduce |
| --- | --- | --- | --- |
| sap-en-512 | uris.memo-too-long | uris.memo-too-long | `node matrix.cjs --case sap-en-512` |
| sap-pair-1 | different: count | uris.multiple-payments | `node matrix.cjs --case sap-pair-1` |
| sap-pair-2 | different: count | uris.multiple-payments | `node matrix.cjs --case sap-pair-2` |
| sap-pair-7 | different: count | uris.multiple-payments | `node matrix.cjs --case sap-pair-7` |
| sap-pair-21 | different: count | uris.multiple-payments | `node matrix.cjs --case sap-pair-21` |
| ua-en-512 | uris.memo-too-long | uris.memo-too-long | `node matrix.cjs --case ua-en-512` |
| ua-pair-1 | different: count | uris.multiple-payments | `node matrix.cjs --case ua-pair-1` |
| ua-pair-2 | different: count | uris.multiple-payments | `node matrix.cjs --case ua-pair-2` |
| ua-pair-7 | different: count | uris.multiple-payments | `node matrix.cjs --case ua-pair-7` |
| ua-pair-21 | different: count | uris.multiple-payments | `node matrix.cjs --case ua-pair-21` |

## Review guidance

Check that a multi-payment request keeps both payments or returns an explicit refusal. A partial target needs review before any wallet handoff. For memo refusals, compare sap-en-512 with sap-ru-512 and sap-en-511 to distinguish UTF-8 bytes from UTF-16 units.

Reference checks use Prism 6.0 and Rust zip321 0.8.0. Zingo address checks are simulated for public fixtures. Parser outputs only. No device, signatures or funds. PASS does not certify wallet safety or compatibility with every case.

- [Zingo 3.1.0-361](https://github.com/zingolabs/zingo-mobile/blob/90f184d85a5f60c0c76c86c5390eb68f700ba5dc/app/uris/parseZcashURI.ts)
- [Zingo 3.1.1-362](https://github.com/zingolabs/zingo-mobile/blob/d921891d3e4472f3bb8e5192221b8ca835ba0b3c/app/uris/parseZcashURI.ts)
