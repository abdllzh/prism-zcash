// Only the publicly documented, already checked testnet fixture destinations.
export default {
  async isValidAddress(address: string, chain: string) {
    return { isValid: chain === 'test' && globalThis.fixtureAddresses.has(address), shieldedOnlyUA: '' }
  },
}
