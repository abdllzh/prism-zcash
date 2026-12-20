# Prism SDK · local distribution

Use Node 22+. From the Prism checkout, run `npm pack --offline --ignore-scripts`. Rename the generated archive to `prism-zcash.tgz` and copy it to your project. Then install it from that directory. No registry publication or API key required.

    npm install --offline ./prism-zcash.tgz

JavaScript (ESM) and TypeScript use the same named exports. CommonJS consumers can use require('@prism/zcash'). Always treat exceptions as a blocked checkout.

    import {createRequest, verifyPayment, privacyScan} from '@prism/zcash'
    const expected = createRequest({address: trustedAddress, amount: '0.02'})
    const report = verifyPayment({expected, received: scannedUri})
    if (!report.ok) throw new Error('Payment fields differ')
    const flags = privacyScan(scannedUri)

Supply trustedAddress from a trusted testnet invoice and scannedUri from the QR decoder. Use decimal strings to avoid rounding. Request generation takes an address, amount, and optional memo, message and label. Verification only compares supported testnet requests. Identical renumbered payments match. Changes and moves contain indices and field names. A successful comparison does not establish ownership, wallet support or settlement.

Privacy findings name fields and categories only. Public means a transparent address, fallback means a Unified Address includes a transparent receiver, shielded means a shielded receiver exists. Visible means anyone with the request can read that text. Email, phone and invisible-character flags are local heuristics. Check the original manually. Detection can miss sensitive data and flag ordinary numbers.

The included donation page demonstrates the same three operations in a browser. Never log raw payment links or submit keys.
