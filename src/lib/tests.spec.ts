import anyTest, { TestFn } from 'ava'
import { xoshiro128 } from './rngs/xoshiro'
import { Gen } from './gen'
import { RandomNumberGenerator } from './random-number-generator'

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

// test('arrayOf', (t) => {
//   const gen = Gen.safeInteger({ min: 1, max: 100 }).arrayOf(Gen.safeInteger({ min: 2, max: 10 }))
//   t.deepEqual([1, 49, 67], gen.run(t.context.rng))
// })

// test('arrayOf degenerate case', (t) => {
//   const gen = Gen.safeInteger({ min: 1, max: 100 }).arrayOf(Gen.safeInteger({ min: 2, max: 10 }))
//   t.deepEqual([1, 49, 67], gen.run(t.context.rng))
// })

// test('frequency', (t) => {
//   const gen = Gen.frequency([1, Gen.always(1)], [4, Gen.always(null)])
//   t.deepEqual([1, 1, null], gen.arrayOf(Gen.always(10)).run(t.context.rng))
// })
