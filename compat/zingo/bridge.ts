// The test environment has no React Native address service.
// Only pass the known testnet fixtures supplied by the host.
let allowed = new Set<string>()
export function setFixtures(addresses: string[]) {
  allowed = new Set(addresses)
}
export default {
  async isValidAddress(address: string, chain: string) {
    return { isValid: chain === 'test' && allowed.has(address), shieldedOnlyUA: '' }
  },
}
