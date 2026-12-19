export interface RequestFields {
  address: string
  /** Decimal testnet coins as a string, with up to eight fractional digits. */
  amount: string
  memo?: string
  message?: string
  label?: string
}
export interface Report {
  ok: boolean
  network: 'testnet'
  expectedCount: number
  actualCount: number
  transparentCount: number
  changes: Array<{
    index: number
    field: 'address' | 'amount' | 'memo' | 'label' | 'message' | 'added' | 'removed'
  }>
  moves: Array<{ from: number; to: number }>
}
export interface Finding {
  index: number
  field: 'address' | 'label' | 'memo' | 'message'
  kind: 'public' | 'shielded' | 'fallback' | 'visible' | 'email' | 'phone' | 'invisible'
}
/** Throws on malformed or out-of-profile data. No amount rounding. */
export function createRequest(fields: RequestFields): string
/** Throws on unsupported inputs. A mismatch returns ok=false. */
export function verifyPayment(pair: { expected: string; received: string }): Report
export function privacyScan(uri: string): Finding[]
declare const sdk: {
  createRequest: typeof createRequest
  verifyPayment: typeof verifyPayment
  privacyScan: typeof privacyScan
}
export default sdk
