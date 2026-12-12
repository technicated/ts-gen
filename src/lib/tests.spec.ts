import anyTest, { TestFn } from 'ava'
import { xoshiro128 } from './rngs/xoshiro.js'
import { Gen } from './gen.js'
import { RandomNumberGenerator } from './random-number-generator.js'

const test = anyTest as TestFn<{ rng: RandomNumberGenerator }>

test.beforeEach((t) => {
  t.context.rng = xoshiro128(0)
})

test('xoshiro', (t) => {
  const g = xoshiro128({ unsafeState: [1, 2, 3, 4] })

  t.deepEqual(
    [641, 1573767, 3222811527, 3517856514, 836907274],
    [g.next(), g.next(), g.next(), g.next(), g.next()],
  )
})

test('map', (t) => {
  const gen = Gen.bool.map((s) => String(s))
  t.deepEqual('false', gen.run(t.context.rng))
})

test('zip', (t) => {
  const [bool, int] = Gen.zip(Gen.bool, Gen.safeInteger({ min: 1, max: 10 })).run(t.context.rng)
  t.deepEqual(false, bool)
  t.deepEqual(5, int)
})

test('flatMap', (t) => {
  const gen = Gen.bool.flatMap((bool) => bool ? Gen.always(1) : Gen.always(2))
  t.deepEqual(2, gen.run(t.context.rng))
})

test('compactMap', (t) => {
  const gen = Gen.bool.compactMap((bool) => bool ? null : 'Compacted!')
  t.deepEqual('Compacted!', gen.run(t.context.rng))
})

test('filter', (t) => {
  const gen = Gen.bool.filter((bool) => !bool)
  t.deepEqual(false, gen.run(t.context.rng))
})

test('always', (t) => {
  const gen = Gen.always(42)
  t.deepEqual(42, gen.run(t.context.rng))
})

test('arrayOf', (t) => {
  const gen = Gen.safeInteger({ min: 1, max: 100 })
    .arrayOfLength(Gen.safeInteger({ min: 2, max: 10 }))

  t.deepEqual([72, 24, 80, 93], gen.run(t.context.rng))
})

test('arrayOf (degenerate case)', (t) => {
  const gen = Gen.safeInteger({ min: 1, max: 100 })
    .arrayOfLength(Gen.safeInteger({ min: 0, max: 0 }))

  t.deepEqual([], gen.run(t.context.rng))
})

test('frequency', (t) => {
  const gen = Gen.frequency([1, Gen.always(1)], [4, Gen.always(null)])
  t.deepEqual(
    [null, null, null, null, null, 1, null, null, null, 1],
    gen.arrayOfLength(Gen.always(10)).run(t.context.rng),
  )
})

test('nullable', (t) => {
  const gen = Gen.bool.nullable([1, 3])
  t.deepEqual(
    [null, null, true, false, false, true, null, true, null, true],
    gen.arrayOfLength(Gen.always(10)).run(t.context.rng),
  )
})

test('elementOf', (t) => {
  t.deepEqual('hello', Gen.elementOf(['hello', 'goodbye']).run(t.context.rng))
  t.deepEqual('goodbye', Gen.always(['hello', 'goodbye']).element().run(t.context.rng))
})

test('shuffled', (t) => {
  const suit = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

  t.deepEqual(
    ['9', 'J', '10', 'Q', '5', 'K', '4', '2', '3', 'A', '6', '7', '8'],
    Gen.shuffled(suit).run(t.context.rng),
  )

  t.deepEqual(
    ['A', 'Q', '9', '2', '3', '5', '4', '10', 'J', 'K', '8', '7', '6'],
    Gen.always(suit).shuffled().run(t.context.rng),
  )
})

// ---------------------------------------------------------------------------------------------------------

test('number', (t) => {
  t.deepEqual([
    0.2747170139212095,
    0.7194105897209213,
    0.23642878317643257,
    0.7995037001060141,
    0.9279865222968557,
    0.1683312391095797,
    0.46562875097718137,
    0.20491904670548122,
    0.286294144425675,
    0.017499953740108154,
  ], Gen.number().arrayOfLength(Gen.always(10)).run(t.context.rng))
})

test('object', (t) => {
  const g = Gen.zip(
    Gen.safeInteger({ min: 'a'.charCodeAt(0), max: 'z'.charCodeAt(0) }).map((n) => String.fromCharCode(n)),
    Gen.bool,
  ).object(Gen.always(10))

  t.deepEqual({
    a: true,
    h: false,
    m: true,
    p: false,
    q: false,
    r: true,
    u: true,
    w: true,
  }, g.run(t.context.rng))
})

test('set', (t) => {
  const g = Gen.safeInteger({ min: 'a'.charCodeAt(0), max: 'z'.charCodeAt(0) }).map((n) => String.fromCharCode(n))
    .set(Gen.always(10))

  t.deepEqual(new Set(['h', 's', 'g', 'u', 'y', 'e', 'm', 'f', 'a']), g.run(t.context.rng))
})
