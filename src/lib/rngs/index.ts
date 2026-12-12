import { crypto } from './crypto.js'

export * from './crypto.js'
export * from './math.js'
export * from './xoshiro.js'

/**
 * The default, cryptographically secure {@link RandomNumberGenerator}.
 */
export const defaultRng = crypto()
