import { RandomNumberGenerator } from '../random-number-generator.js'

/**
 * A {@link RandomNumberGenerator} which uses {@link Math.random()} as its
 * source of randomness.
 *
 * This is not suitable for security-sensitive use because
 * {@link Math.random()} is not a cryptographically secure source of
 * randomness.
 */
export const math = new RandomNumberGenerator(() => (Math.random() * 2 ** 32) >>> 0)
