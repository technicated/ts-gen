import test from 'ava'
import { RandomNumberGenerator } from './random-number-generator'

test('Prova', (t) => {
  const g = RandomNumberGenerator.xoshiro128([1, 2, 3, 4])
  t.deepEqual(
    [641, 1573767, 3222811527, 3517856514, 836907274],
    [g.next(), g.next(), g.next(), g.next(), g.next()],
  )
})
