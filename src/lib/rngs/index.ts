import { crypto } from './crypto'

export * from './crypto'
export * from './math'
export * from './xoshiro'

/**
 * The default, cryptographically secure {@link RandomNumberGenerator}.
 */
export const defaultRng = crypto()
