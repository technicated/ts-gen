/**
 * A random number generator that produces uniformly distributed 32-bit
 * unsigned integers.
 *
 * Implementations must return values in the range `0` to `0xFFFFFFFF`
 * (inclusive).
 */
export class RandomNumberGenerator {
  /**
   * Creates a new {@link RandomNumberGenerator}.
   *
   * @param next A function that must return the next random value as a 32-bit
   * unsigned integer (`0` to `0xFFFFFFFF`, inclusive) each time it is called.
   */
  constructor(public readonly next: () => number) {}
}
