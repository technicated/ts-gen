import { RandomNumberGenerator } from './random-number-generator.js'
import { defaultRng } from './rngs/index.js'
import { getCodePoint, isCodePoint } from './string-helpers.js'

/**
 * A computation that produces a value of type {@link T} using a
 * {@link RandomNumberGenerator}.
 *
 * A `Gen` can be executed with a specific random number generator, which is
 * useful when deterministic or otherwise controlled randomness is required.
 * When no generator is provided, {@link defaultRng} is used.
 *
 * @typeParam T The type of value produced by the computation.
 */
export class Gen<Value> {
  /**
   * A generator of random ASCII character.
   *
   * The generated character is uniformly distributed across the 128 characters
   * in the ASCII character set, from `U+0000` through `U+007F`.
   */
  static readonly ascii = Gen.safeInteger({ min: 0, max: 127 }).map((n) => String.fromCodePoint(n))

  /**
   * A generator of random boolean values.
   *
   * The generated value is `true` or `false` with equal probability.
   */
  static readonly bool = new Gen((rng) => rng.next() % 2 === 0)

  /**
   * A generator of random decimal digits.
   *
   * The generated character is uniformly distributed from `'0'` through `'9'`.
   */
  static readonly digit = Gen.unicodeScalarValue({ min: '0', max: '9' })

  /**
   * A generator of random Latin-1 characters.
   *
   * The generated character is uniformly distributed across the 256 code
   * points from `U+0000` through `U+00FF`.
   */
  static readonly latin1 = Gen.safeInteger({ min: 0, max: 255 }).map((n) => String.fromCodePoint(n))

  /**
   * A generator of random Latin letters.
   *
   * The generated character is uniformly distributed across the 26 lowercase
   * and 26 uppercase letters of the English alphabet.
   */
  static readonly letter = Gen.elementOf('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ').map((v) => v!)

  /**
   * A generator of random Latin letters or decimal digits.
   *
   * The generated character is uniformly distributed across the 26 lowercase
   * letters, 26 uppercase letters, and 10 decimal digits.
   */
  static readonly letterOrDigit = Gen.elementOf('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789').map((v) => v!)

  /**
   * A generator of random lowercase Latin letters.
   *
   * The generated character is uniformly distributed from `'a'` through `'z'`.
   */
  static readonly lowercaseLetter = Gen.unicodeScalarValue({ min: 'a', max: 'z' })

  /**
   * A generator of random uppercase Latin letters.
   *
   * The generated character is uniformly distributed from `'A'` through `'Z'`.
   */
  static readonly uppercaseLetter = Gen.unicodeScalarValue({ min: 'A', max: 'Z' })

  /**
   * Creates a generator that always produces the specified value.
   *
   * The generated value does not depend on the {@link RandomNumberGenerator}
   * provided when the generator is run.
   *
   * @typeParam Value - The type of the generated value.
   *
   * @param value The value to generate.
   *
   * @returns A generator that always produces `value`.
   */
  static always<Value>(value: Value): Gen<Value> {
    return new Gen(() => value)
  }

  /**
   * Returns a generator of random Unicode code points.
   *
   * The generated code point is uniformly distributed across the specified
   * inclusive range. If no bounds are provided, the full Unicode code point
   * range from `U+0000` to `U+10FFFF` is used.
   *
   * @returns A generator that produces a uniformly distributed random Unicode
   * code point.
   */
  static codePoint(): Gen<string>

  /**
   * Returns a generator of random Unicode code points greater than or equal to
   * `min`.
   *
   * @param bounds Contains the inclusive lower bound of the generated code
   * points.
   *
   * @returns A generator that produces a uniformly distributed random Unicode
   * code point from `min` through `U+10FFFF`.
   */
  static codePoint(bounds: { min: string }): Gen<string>

  /**
   * Returns a generator of random Unicode code points less than or equal to
   * `max`.
   *
   * @param bounds Contains the inclusive upper bound of the generated code
   * points.
   *
   * @returns A generator that produces a uniformly distributed random Unicode
   * code point from `U+0000` through `max`.
   */
  static codePoint(bounds: { max: string }): Gen<string>

  /**
   * Returns a geenrator of random Unicode code point within the specified
   * inclusive range.
   *
   * @param bounds The inclusive lower and upper bounds of the generated code
   * points.
   *
   * @returns A generator that produces a uniformly distributed random Unicode
   * code point from `min` through `max`.
   */
  static codePoint(bounds: { min: string, max: string }): Gen<string>

  /**
   * Returns a generator of random Unicode code point within the specified
   * inclusive range.
   *
   * A bound must contain exactly one Unicode code point. The bounds themselves
   * may be any Unicode code point, including surrogate code points.
   *
   * @param bounds The inclusive bounds of the generated code points. An
   * omitted `min` defaults to `U+0000`, and an omitted `max` defaults to
   * `U+10FFFF`.
   *
   * @returns A generator that produces a uniformly distributed random Unicode
   * code point within the specified range.
   */
  static codePoint(bounds: { min?: string, max?: string } = {}): Gen<string> {
    const min = bounds.min === undefined ? 0x0000 : getCodePoint(bounds.min, 'min bound')
    const max = bounds.max === undefined ? 0x10FFFF : getCodePoint(bounds.max, 'max bound')

    if (min > max) {
      throw new Error('Invalid code point bounds: min is greater than max.')
    }

    return Gen.safeInteger({ min, max }).map((n) => String.fromCodePoint(n))
  }

  /**
   * Creates a generator that randomly selects an element from a finite
   * iterable.
   *
   * Each element is equally likely to be selected. The iterable is
   * materialized when this method is called, and the resulting generator
   * selects from that collection each time it is run.
   *
   * If the iterable is empty, the generator always produces `null`.
   *
   * @typeParam Value - The type of elements in the iterable.
   *
   * @param collection The finite iterable from which to select an element.
   *
   * @returns A generator that produces a randomly selected element from
   * `collection`, or `null` if the iterable is empty.
   */
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  static elementOf<Value extends {}>(collection: Iterable<Value>): Gen<Value | null> {
    const array = [...collection]
    if (array.length === 0) return Gen.always(null)
    return Gen.safeInteger({ min: 0, max: array.length - 1 }).map((idx) => array[idx])
  }

  /**
   * Creates a generator that selects among multiple generators according to
   * their relative weights.
   *
   * The probability of selecting a generator is proportional to its weight.
   * For example, `frequency([1, a], [3, b])` selects `a` with probability 1/4
   * and `b` with probability 3/4.
   *
   * Each weight must be a positive safe integer, and the sum of all weights
   * must also be a safe integer.
   *
   * @typeParam Value - The type of value produced by the generators.
   *
   * @param distribution The generators and their relative weights. Each tuple
   * consists of a positive weight and the generator to which that weight applies.
   *
   * @returns A generator that selects and runs one of the supplied generators
   * according to their relative weights.
   */
  static frequency<Value>(...distribution: Array<readonly [number, Gen<Value>]>): Gen<Value> {
    if (distribution.length === 0) {
      throw new Error('Invalid distribution, at least one entry is required.')
    }

    let total = 0

    for (const [weight] of distribution) {
      if (!Number.isSafeInteger(weight) || (weight <= 0)) {
        throw new Error('Invalid distribution, weight must be a positive safe integer.')
      }

      total += weight

      if (!Number.isSafeInteger(total)) {
        throw new Error('Invalid distribution, total weight exceeds the safe integers range.')
      }
    }

    return Gen.safeInteger({ min: 0, max: total - 1 }).flatMap((n) => {
      let remaining = n

      for (const [weight, generator] of distribution) {
        remaining -= weight
        if (remaining < 0) return generator
      }

      throw new Error('Unreachable')
    })
  }

  /**
   * Creates a generator of uniformly distributed random numbers in the range
   * `[0, 1)`.
   *
   * @returns A generator that produces a random number greater than or equal
   * to `0` and strictly less than `1`.
   */
  static number(): Gen<number> {
    return new Gen((rng) => {
      const hi = rng.next() >>> 5
      const lo = rng.next() >>> 6

      return (hi * 2 ** 26 + lo) / 2 ** 53
    })
  }

  /**
   * Creates a generator of random safe integers draw from the whole
   * JavaScript's safe-integer range.
   *
   * @returns A generator that produces a random safe integer.
   */
  static safeInteger(): Gen<number>

  /**
   * Creates a generator of random safe integers greater than or equal to
   * `min`.
   *
   * @param bounds Contains the inclusive lower bound.
   *
   * @returns A generator that produces a random safe integer in the range
   * `[min, MAX_SAFE_INTEGER]`.
   */
  static safeInteger(bounds: { min: number }): Gen<number>

  /**
   * Creates a generator of random safe integers less than or equal to `max`.
   *
   * @param bounds Contains the inclusive upper bound.
   *
   * @returns A generator that produces a random safe integer in the range
   * `[MIN_SAFE_INTEGER, max]`.
   */
  static safeInteger(bounds: { max: number }): Gen<number>

  /**
   * Creates a generator of random safe integers between `min` and `max`,
   * inclusive.
   *
   * @param bounds The inclusive lower and upper bounds.
   *
   * @returns A generator that produces a random safe integer in the range
   * `[min, max]`.
   */
  static safeInteger(bounds: { min: number, max: number }): Gen<number>

  /**
   * Creates a generator of uniformly distributed random safe integers.
   *
   * Both `min` and `max` are inclusive. If a bound is omitted, the
   * corresponding limit of the JavaScript safe-integer range is used.
   *
   * @param bounds The inclusive bounds of the generated values.
   *
   * @returns A generator that produces a uniformly distributed random safe
   * integer within the specified bounds.
   */
  static safeInteger(bounds: { min?: number, max?: number } = {}): Gen<number> {
    const { min, max } = { min: Number.MIN_SAFE_INTEGER, max: Number.MAX_SAFE_INTEGER, ...bounds }

    if (!Number.isSafeInteger(min)) throw new Error('"min" must be a safe integer.')
    if (!Number.isSafeInteger(max)) throw new Error('"max" must be a safe integer.')
    if (max < min) throw new Error('"max" must be >= "min"!')

    // Use rejection sampling to map the 64-bit random value into the requested
    // range without introducing modulo bias.

    // BigInt is used because the intermediate multiplication can exceed the
    // range safely representable by JavaScript numbers.

    const bigMin = BigInt(min)
    const bigMax = BigInt(max)
    const s = bigMax - bigMin + 1n

    const _2L = 2n ** 64n

    return new Gen((rng) => {
      // let __safe__ = 0

      let x = (BigInt(rng.next()) << 32n) | BigInt(rng.next())
      let m = x * s
      let l = m % _2L

      if (l < s) {
        const t = (_2L - s) % s

        while (l < t) {
          // if (__safe__++ > 100) {
          // throw new Error('Unable to rand')
          // }

          x = (BigInt(rng.next()) << 32n) | BigInt(rng.next())
          m = x * s
          l = m % _2L
        }
      }

      return Number(bigMin + m / _2L)
    })
  }

  /**
   * Combines an array of generators into a generator that produces an array of
   * their generated values.
   *
   * Each generator is run using the same {@link RandomNumberGenerator}, and
   * the resulting array preserves the order of the input generators.
   *
   * @typeParam A - The type of values produced by the generators.
   *
   * @param array The generators to combine.
   *
   * @returns A generator that produces an array containing the value generated
   * by each input generator.
   */
  static sequence<A>(array: Array<Gen<A>>): Gen<Array<A>> {
    return Gen.traverse(array, (value) => value)
  }

  /**
   * Creates a generator that produces a uniformly shuffled copy of an array.
   *
   * Each possible permutation of the input array has equal probability of
   * being generated. The input array is not modified.
   *
   * @typeParam Value - The type of elements in the array.
   *
   * @param array The array to shuffle.
   *
   * @returns A generator that produces a randomly shuffled copy of array.
   */
  static shuffled<Value>(array: Value[]): Gen<Value[]> {
    // Fisher–Yates / Knuth Shuffle

    return Gen.number().arrayOfLength(Gen.always(array.length)).map((numbers) => {
      const result = [...array]
      let currentIndex = result.length

      while (currentIndex !== 0) {
        const randomIndex = Math.floor(numbers[currentIndex - 1] * currentIndex)
        currentIndex -= 1
        ;[result[currentIndex], result[randomIndex]] = [result[randomIndex], result[currentIndex]]
      }

      return result
    })
  }

  /**
   * Creates a function that transforms the values produced by an array of
   * generators.
   *
   * Each generator is run using the same {@link RandomNumberGenerator}, and
   * the transformation is applied to each generated value. The resulting array
   * preserves the order of the input generators.
   *
   * @typeParam A - The type of values produced by the generators.
   * @typeParam B - The type of values produced by the transformation.
   *
   * @param transform A function that transforms each generated value.
   *
   * @returns A function that accepts an array of generators and returns a
   * generator producing an array of transformed values.
   */
  static traverse<A, B>(transform: (value: A) => B): (array: Array<Gen<A>>) => Gen<Array<B>>

  /**
   * Creates a generator that transforms the values produced by an array of
   * generators.
   *
   * Each generator is run using the same {@link RandomNumberGenerator}, and
   * the transformation is applied to each generated value. The resulting array
   * preserves the order of the input generators.
   *
   * @typeParam A - The type of values produced by the generators.
   * @typeParam B - The type of values produced by the transformation.
   *
   * @param array The generators whose values should be transformed.
   * @param transform A function that transforms each generated value.
   *
   * @returns A generator producing an array of transformed values.
   */
  static traverse<A, B>(array: Array<Gen<A>>, transform: (value: A) => B): Gen<Array<B>>

  static traverse<A, B>(
    ...args:
      | [transform: (value: A) => B]
      | [array: Array<Gen<A>>, transform: (value: A) => B]
  ) {
    if (args.length === 1) {
      const [transform] = args

      return (array: Array<Gen<A>>) => {
        return new Gen((rng) => array.map((g) => transform(g.runFn(rng))))
      }
    } else {
      const [array, transform] = args

      return new Gen((rng) => array.map((g) => transform(g.runFn(rng))))
    }
  }

  /**
   * Returns a generator of random Unicode scalar values.
   *
   * The generated scalar value is uniformly distributed across the specified
   * inclusive range, excluding surrogate code points (`U+D800` through
   * `U+DFFF`). If no bounds are provided, the full Unicode scalar value range
   * is used.
   *
   * @returns A generator that produces a uniformly distributed random Unicode
   * scalar value.
   */
  static unicodeScalarValue(): Gen<string>

  /**
   * Returns a generator of random Unicode scalar values greater than or equal
   * to `min`.
   *
   * @param bounds The inclusive lower bound of the generated scalar values.
   *
   * @returns A generator that produces a uniformly distributed random Unicode
   * scalar value from `min` through `U+10FFFF`, excluding surrogate code
   * points.
   */
  static unicodeScalarValue(bounds: { min: string }): Gen<string>

  /**
   * Returns a generator of random Unicode scalar values less than or equal to
   * `max`.
   *
   * @param bounds The inclusive upper bound of the generated scalar values.
   *
   * @returns A generator that produces a uniformly distributed random Unicode
   * scalar value from `U+0000` through `max`, excluding surrogate code points.
   */
  static unicodeScalarValue(bounds: { max: string }): Gen<string>

  /**
   * Returns a generator of random Unicode scalar values within the specified
   * inclusive range.
   *
   * @param bounds The inclusive lower and upper bounds of the generated scalar
   * values.
   *
   * @returns A generator that produces a uniformly distributed random Unicode
   * scalar value from `min` through `max`, excluding surrogate code points.
   */
  static unicodeScalarValue(bounds: { min: string, max: string }): Gen<string>

  /**
   * Returns a generator of random Unicode scalar values within the specified
   * inclusive range.
   *
   * A bound must contain exactly one Unicode code point. Surrogate code points
   * may be specified as bounds, but are never produced by the generator.
   * An omitted `min` defaults to `U+0000`, and an omitted `max` defaults to
   * `U+10FFFF`.
   *
   * If the specified range contains no Unicode scalar values (i.e. it only
   * consists of surrogate code points), an error is thrown.
   *
   * @param bounds The inclusive bounds of the generated scalar values.
   *
   * @returns A generator that produces a uniformly distributed random Unicode
   * scalar value within the specified range, excluding surrogate code points
   * (`U+D800` through `U+DFFF`).
   */
  static unicodeScalarValue(bounds: { min?: string, max?: string } = {}): Gen<string> {
    const min = bounds.min === undefined ? 0x0000 : getCodePoint(bounds.min, 'min bound')
    const max = bounds.max === undefined ? 0x10FFFF : getCodePoint(bounds.max, 'max bound')

    if (min > max) {
      throw new Error('Invalid code point bounds: min is greater than max.')
    }

    if (min >= 0xD800 && max <= 0xDFFF) {
      throw new Error('Invalid Unicode scalar value bounds: range contains no scalar values.')
    }

    return Gen.safeInteger({ min, max })
      .filter((n) => n < 0xD800 || n > 0xDFFF)
      .map((n) => String.fromCodePoint(n))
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
    return new Gen((rng) => gens.map((g) => g.runFn(rng)) as Values)
  }

  /**
   * Creates a new {@link Gen}.
   *
   * @param runFn The computation to execute. The provided
   * {@link RandomNumberGenerator} should be used as the source of randomness
   * for the generated value.
   */
  constructor(private readonly runFn: (rng: RandomNumberGenerator) => Value) {}

  /**
   * Executes the computation using {@link defaultRng} as the source of
   * randomness.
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
    return this.runFn(rng ?? defaultRng)
  }

  /**
   * Creates a generator that produces an array containing a generated number
   * of values.
   *
   * The supplied generator is executed once for each element of the generated
   * array. If the generated length is less than or equal to zero, an empty
   * array is produced.
   *
   * @param length A generator that produces the length of the generated array.
   *
   * @returns A generator that produces an array containing values generated by
   * this generator.
  */
  arrayOfLength(length: Gen<number>): Gen<Value[]> {
    return length.flatMap((len) => {
      if (!Number.isSafeInteger(len)) {
        throw new Error('Invalid length generated for `Gen.arrayOfLength()`.')
      }

      if (len <= 0) return Gen.always([])

      return new Gen((rng) => {
        const result = new Array<Value>(len)
        for (let i = 0; i < len; i += 1) result[i] = this.runFn(rng)
        return result
      })
    })
  }

  /**
   * Returns a generator of transformed values, discarding `null` results and
   * retrying until a non-null value is produced.
   *
   * @typeParam NewValue - The type of value produced by the transformation.
   *
   * @param transform A function that transforms each generated value into a
   * value or `null`. `null` results are discarded and the transformation is
   * retried with another generated value.
   *
   * @returns A generator that produces the first non-null value returned by
   * `transform`.
   *
   * @remarks
   * The generator may execute `transform` an unbounded number of times if
   * `transform` frequently returns `null`, or indefinitely if it always does.
   */
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  compactMap<NewValue extends {}>(transform: (value: Value) => NewValue | null): Gen<NewValue> {
    return new Gen((rng) => {
      while (true) {
        const result = transform(this.runFn(rng))
        if (result !== null) return result
      }
    })
  }

  /**
   * Creates a generator that randomly selects an element from each generated
   * array.
   *
   * Each element has an equal probability of being selected. If the generated
   * array is empty, the generator produces `null`.
   *
   * @typeParam Value - The type of elements in the generated arrays.
   *
   * @returns A generator that produces a randomly selected element from each
   * generated array, or `null` when the generated array is empty.
   */
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  element<Value extends {}>(this: Gen<Value[]>): Gen<Value | null> {
    return this.flatMap((array) => Gen.elementOf(array))
  }

  /**
   * Returns a generator of values which satisfy the specified predicate.
   *
   * Values for which `predicate` returns `false` are discarded and generation
   * is retried with another value.
   *
   * @param predicate A function that determines whether a generated value
   * satisfies the required condition.
   *
   * @returns A generator that produces values satisfying `predicate`.
   *
   * @remarks
   * The generator may execute `predicate` an unbounded number of times if
   * `predicate` frequently returns `false`, or indefinitely if it always does.
   */
  filter(predicate: (value: Value) => boolean): Gen<Value> {
    return new Gen((rng) => {
      while (true) {
        const result = this.runFn(rng)
        if (predicate(result)) return result
      }
    })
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
   * Creates a generator that produces either a value from this generator or
   * `null`, according to the specified relative weights.
   *
   * The probability of producing a value is proportional to `ratio[0]`, while
   * the probability of producing `null` is proportional to `ratio[1]`.
   *
   * For example, a ratio of `[3, 1]` produces a value with probability `3/4`
   * and `null` with probability `1/4`.
   *
   * @param ratio The relative weights for producing a value and producing
   * `null`, respectively. Both weights must be positive safe integers.
   *
   * @returns A generator that produces either a value from this generator or
   * `null` according to the specified ratio.
   */
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  nullable<Value extends {}>(this: Gen<Value>, weights: [value: number, null: number]): Gen<Value | null> {
    return Gen.frequency([weights[0], this], [weights[1], Gen.always(null)])
  }

  /**
   * Creates a generator that produces an object from randomly generated
   * key-value pairs.
   *
   * The generated object contains *at most* the specified number of
   * properties.
   * The generator produces exactly that many key-value pairs, but repeated
   * keys are overwritten by later values and therefore reduce the number of
   * distinct properties in the resulting object.
   *
   * If the generated maximum count is less than or equal to zero, an empty
   * object is produced.
   *
   * @typeParam K - The type of keys generated by this generator.
   * @typeParam V - The type of values generated by this generator.
   *
   * @param maxCount A generator that determines the maximum number of
   * properties in the generated object.
   *
   * @returns A generator that produces an object containing randomly generated
   * key-value pairs, with at most `maxCount` distinct properties.
   */
  object<K extends string, V>(this: Gen<[K, V]>, maxCount: Gen<number>): Gen<Partial<Record<K, V>>> {
    return maxCount.flatMap((n) => {
      if (!Number.isSafeInteger(n)) {
        throw new Error('Invalid count generated for `Gen.object()`.')
      }

      if (n <= 0) return Gen.always({})

      return new Gen((rng) => {
        const result: Partial<Record<K, V>> = {}

        for (let i = 0; i < n; i += 1) {
          const [k, v] = this.runFn(rng)
          result[k] = v
        }

        return result
      })
    })
  }

  /**
   * Creates a generator that retries generation when an attempt throws.
   *
   * The original generator is run repeatedly until an attempt succeeds or
   * `maxAttempts` is reached. Each invocation of the resulting generator
   * starts with a fresh attempt budget.
   *
   * If `maxAttempts` is `POSITIVE_INFINITY` and every attempt fails,
   * generation never completes. The same random number generator is used for
   * every attempt.
   *
   * @param maxAttempts The maximum number of attempts, including the initial
   * attempt. Defaults to `POSITIVE_INFINITY`, allowing retries until an
   * attempt succeeds.
   *
   * @returns A generator that retries failed attempts.
   */
  retry(maxAttempts: number = Number.POSITIVE_INFINITY): Gen<Value> {
    if (
      (maxAttempts <= 0)
      || (!Number.isSafeInteger(maxAttempts) && (maxAttempts !== Number.POSITIVE_INFINITY))
    ) {
      throw new Error('maxAttempts must be a positive safe integer or Infinity.')
    }

    return new Gen((rng) => {
      let attempts = 0

      while (true) {
        attempts += 1

        try {
          return this.runFn(rng)
        } catch (err) {
          if (attempts === maxAttempts) {
            throw err
          }
        }
      }
    })
  }

  /**
   * Creates a generator that produces a `Set` from randomly generated values.
   *
   * The generator produces exactly the specified number of values, but
   * duplicate values are discarded by the set. Consequently, the resulting set
   * contains at most the specified number of elements.
   *
   * If the generated count is less than or equal to zero, an empty set is
   * produced.
   *
   * @param maxCount A generator that determines the maximum number of elements
   * in the generated set.
   *
   * @returns A generator that produces a set containing at most `maxCount`
   * distinct values.
   */
  set(maxCount: Gen<number>): Gen<Set<Value>> {
    return maxCount.flatMap((n) => {
      if (!Number.isSafeInteger(n)) {
        throw new Error('Invalid count generated for `Gen.set()`.')
      }

      if (n <= 0) return Gen.always(new Set())

      return new Gen((rng) => {
        const result = new Set<Value>()

        for (let i = 0; i < n; i += 1) {
          result.add(this.runFn(rng))
        }

        return result
      })
    })
  }

  /**
   * Creates a generator that produces a shuffled copy of each generated array.
   *
   * Each possible permutation of a generated array has equal probability of
   * being produced. The generated array is not modified.
   *
   * @typeParam Value - The type of elements in the generated arrays.
   *
   * @returns A generator that produces randomly shuffled copies of the arrays
   * generated by this generator.
   */
  shuffled<Value>(this: Gen<Value[]>): Gen<Value[]> {
    return this.flatMap((array) => Gen.shuffled(array))
  }

  /**
   * Creates a generator that produces strings of a generated length from
   * *single-code-point values* produced by this generator.
   *
   * The generated string contains exactly the number of Unicode code points
   * specified by `length`.
   *
   * Values generated by this generator that do not contain exactly one Unicode
   * code point are discarded and generation is retried.
   *
   * The resulting generator may execute this generator an unbounded number of
   * times if it frequently produces values containing more than one code
   * point, or indefinitely if it never produces a single-code-point value.
   *
   * @param length A generator that produces the number of Unicode code points
   * in the generated string.
   *
   * @returns A generator that produces strings composed of values generated by
   * this generator, with the specified number of Unicode code points.
   */
  stringOfLength(this: Gen<string>, length: Gen<number>): Gen<string> {
    return this
      .filter((n) => isCodePoint(n))
      .arrayOfLength(length)
      .map((c) => c.join(''))
  }
}
