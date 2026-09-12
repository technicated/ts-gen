import { RandomNumberGenerator } from './random-number-generator'

/**
 * A computation that produces a value of type {@link T} using a
 * {@link RandomNumberGenerator}.
 *
 * A `Gen` can be executed with a specific random number generator, which is
 * useful when deterministic or otherwise controlled randomness is required.
 * When no generator is provided, {@link RandomNumberGenerator.default} is
 * used.
 *
 * @typeParam T The type of value produced by the computation.
 */
export class Gen<Value> {
  /**
   * A generator of random boolean values.
   *
   * The generated value is `true` or `false` with equal probability.
   */
  static readonly bool = new Gen((rng) => rng.next() % 2 === 0)

  /**
   * Creates a new {@link Gen}.
   *
   * @param runFn The computation to execute. The provided
   * {@link RandomNumberGenerator} should be used as the source of randomness
   * for the generated value.
   */
  constructor(private readonly runFn: (rng: RandomNumberGenerator) => Value) {}

  /**
   * Executes the computation using {@link RandomNumberGenerator.default} as
   * the source of randomness.
   *
   * @returns The value produced by the computation.
   */
  run(): Value

  /**
   * Executes the computation using the specified
   * {@link RandomNumberGenerator}.
   *
   * @param rng The random number generator to use as the source of randomness.
   *
   * @returns The value produced by the computation.
   */
  run(rng: RandomNumberGenerator): Value

  run(rng?: RandomNumberGenerator): Value {
    return this.runFn(rng ?? RandomNumberGenerator.default)
  }

  /**
   * Transforms a generator of `Value`s into a generator of `NewValue`s by
   * applying a transformation, without changing its source of randomness.
   *
   * @typeParam NewValue - The type of value produced by the transformed
   * generator.
   *
   * @param transform A function that transforms the generated value.
   *
   * @returns A generator of `NewValue`s.
   */
  map<NewValue>(transform: (value: Value) => NewValue): Gen<NewValue> {
    return new Gen((rng) => transform(this.runFn(rng)))
  }

  /**
   * Transforms a generator of `Value`s into a generator of `NewValue`s by
   * transforming a value into a generator of `NewValue`s, using the same
   * source of randomness for both computations.
   *
   * @typeParam NewValue - The type of value produced by the transformed generator.
   *
   * @param transform A function that transforms the generated value into a
   * generator of `NewValue`s.
   *
   * @returns A generator of `NewValue`s.
   */
  flatMap<NewValue>(transform: (value: Value) => Gen<NewValue>): Gen<NewValue> {
    return new Gen((rng) => transform(this.runFn(rng)).runFn(rng))
  }

  /**
   * Combines multiple generators into a generator that produces all of their
   * values.
   *
   * The generators are executed in the order in which they are provided, using
   * the same {@link RandomNumberGenerator} for each of them. The generated
   * values are returned in the same order as the generators were provided.
   *
   * @typeParam Values - The tuple of values produced by the generators.
   *
   * @param gens The generators to combine.
   *
   * @returns A generator that produces a tuple containing the values generated
   * by each generator, in the same order in which they were provided.
   */
  static zip<Values extends unknown[]>(
    ...gens: { [K in keyof Values]: Gen<Values[K]> }
  ): Gen<Values> {
    return new Gen((rng) => gens.map((g) => g.run(rng)) as Values)
  }
}
