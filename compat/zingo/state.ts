export { ZcashUriFieldEnum } from './ZcashUriFieldEnum'
export const errorKeyed = (errorKey: string, param?: string) => ({ kind: 'error', errorKey, param })
export const GlobalConst = { zcash: 'zcash:', memoMaxLength: 511 }
