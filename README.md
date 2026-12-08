# @technicated/ts-gen

A functional, composable random value generation library for TypeScript.

Build complex random generators by combining smaller ones. Transform generated values, compose dependent generators, and control the source of randomness.

Inspired by [Point-Free's Swift Gen library](https://github.com/pointfreeco/swift-gen).

## Features

- **Composable by design:** build generators with `map`, `flatMap`, `zip`, `sequence`, and `traverse`.
- **Primitive and Unicode generators:** generate booleans, numbers, safe integers, ASCII and Latin-1 characters, letters, digits, code points, and Unicode scalar values.
- **Collection generators:** generate arrays, objects, sets, shuffled collections, and randomly selected elements.
- **Useful combinators:** filter or transform generated values, retry failed generation, and select generators using weighted probabilities.
- **Pluggable randomness:** use Web Crypto, `Math.random()`, or a seeded xoshiro128++ pseudorandom number generator. Or bring your own!

## Installation

```bash
npm install @technicated/ts-gen
```

## Getting started

```typescript
import { Gen } from '@technicated/ts-gen'

const age = Gen.safeInteger({ min: 18, max: 99 })

console.log(age.run())
// 35 - for example
```

A `Gen<Value>` describes a computation that can produce a value of type `Value`. Creating a generator does not generate a value; call `run()` to execute it.

### Compose generators

Generators can be combined and transformed to describe more complex values:

```typescript
const user = Gen.zip(
  Gen.elementOf(['Alice', 'Bob', 'Charlie']),
  Gen.safeInteger(),
).map(([name, age]) => ({ name, age }))

console.log(user.run())
// { name: 'Bob', age: 42 } - for example
```

`map` transforms a generated value, while `zip` combines multiple generators into one generator that produces a tuple of their results.

For dependent generation, use `flatMap`:

```typescript
interface Booking {
  checkIn: Date
  checkOut: Date
}

function randomDate(min: Date, max: Date): Gen<Date> { ... }

const bookingGen: Gen<Booking> = randomDate(today, nextYear)
  .flatMap((checkIn) => {
    const maxCheckOut = addDays(checkIn, 14)

    return randomDate(checkIn, maxCheckOut)
      .map((checkOut) => ({ checkIn, checkOut }))
  })

console.log(bookingGen.run())
// { checkIn: 2026-12-07T..., checkOut: 2026-12-12T... } - for example
```

## API overview

The API is documented in the source code with JSDoc. This section gives a high-level overview; consult the declarations for signatures, parameters, and detailed behavior.

### Built-in generators

The following generators are available as static properties or methods on `Gen`:

| API | Description |
|---|---|
| `Gen.ascii` | Generates an ASCII character. |
| `Gen.bool` | Generates a boolean. |
| `Gen.digit` | Generates a decimal digit. |
| `Gen.latin1` | Generates a character in the Latin-1 range. |
| `Gen.letter` | Generates a Latin letter. |
| `Gen.letterOrDigit` | Generates a Latin letter or digit. |
| `Gen.lowercaseLetter` | Generates a lowercase Latin letter. |
| `Gen.uppercaseLetter` | Generates an uppercase Latin letter. |
| `Gen.codePoint()` | Generates a Unicode code point. |
| `Gen.number()` | Generates a number in the range `[0, 1)`. |
| `Gen.safeInteger()` | Generates a uniformly distributed safe integer. |
| `Gen.unicodeScalarValue()` | Generates a Unicode scalar value. |

### Creating generators

| API | Description |
|---|---|
| `Gen.always(value)` | Creates a generator that always produces the supplied value. |
| `Gen.elementOf(collection)` | Randomly selects an element from an iterable. |
| `Gen.frequency(...distribution)` | Selects a generator according to the supplied weights. |

### Combining and transforming generators

| API | Description |
|---|---|
| `map(transform)` | Transforms a generated value. |
| `flatMap(transform)` | Uses a generated value to choose another generator. |
| `filter(predicate)` | Retries until a generated value satisfies a predicate. |
| `compactMap(transform)` | Retries until a transformation produces a non-`null` value. |
| `retry(maxAttempts?)` | Retries generation when an attempt throws. |
| `nullable(weights)` | Generates a value or `null` according to relative weights. |
| `zip(...gens)` | Combines multiple generators into a tuple. |
| `Gen.sequence(array)` | Combines an array of generators into a generator of an array. |
| `Gen.traverse(transform)(array)` | Transforms and combines an array of generators. |

### Collections and strings

| API | Description |
|---|---|
| `arrayOfLength(length)` | Generates an array with a generated length. |
| `element()` | Randomly selects an element from a generated array. |
| `shuffled()` | Generates a shuffled copy of a generated array. |
| `Gen.shuffled(array)` | Generates a shuffled copy of a supplied array. |
| `object(maxCount)` | Generates an object from generated key-value pairs. |
| `set(maxCount)` | Generates a set from generated values. |
| `stringOfLength(length)` | Generates a string containing a generated number of code points. |

## Examples

### Weighted choices with `frequency`

`frequency` combines generators using relative weights. A higher weight makes a generator more likely to be selected:

```typescript
const weather = Gen.frequency(
  [5, Gen.always('sunny')],
  [3, Gen.always('cloudy')],
  [2, Gen.always('rainy')],
)

console.log(weather.run())
```

In this example, the relative probabilities are 50%, 30%, and 20%, respectively.

### Dependent generation with `flatMap`

`flatMap` lets the result of one generator determine which generator runs next. Here, a weighted choice determines how many letters to generate:

```typescript
const word = Gen.frequency(
  [3, Gen.always(3)],
  [2, Gen.always(5)],
  [1, Gen.always(8)],
).flatMap((length) =>
  Gen.letter.arrayOfLength(Gen.always(length)),
).map((letters) => letters.join(''))

console.log(word.run())
```

The length is selected first; the letter generator then produces an array of exactly that length, which is joined into a string.

### Generating collections

Generators can produce collections directly. For example, generate an array of five random letters:

```typescript
const letters = Gen.letter.arrayOfLength(Gen.always(5))

console.log(letters.run())
// ['a', 'Q', 'm', 'B', 'z'] — for example
```

You can also generate a set, where repeated values are naturally discarded:

```typescript
const uniqueLetters = Gen.letter.set(Gen.always(5))

console.log(uniqueLetters.run())
// Set { 'a', 'Q', 'm', 'B', 'z' } — for example
```

Or generate an object from random key-value pairs:

```typescript
const entries = Gen.zip(Gen.letter, Gen.number())
const record = entries.object(Gen.always(4))

console.log(record.run())
// { a: 0.23, Q: 0.81, m: 0.46, B: 0.09 } — for example
```

### Password generation

A contrived example of a password generation algorithm, inspired by Apple's default algorithm, which uses several of the library's functionalities:

```typescript
const vowels = ['a', 'e', 'i', 'o', 'u']
const vowelGen = Gen.elementOf(vowels)
const consonantGen = Gen.lowercaseLetter.filter((c) => !vowels.includes(c))

// a consonant-vowel-consonant triplet generator
const cvc = Gen.zip(consonantGen, vowelGen, consonantGen)
  .map((items) => items.join(''))

const hyphenGen = Gen.always('-')

// 6 lowercase letters, an hyphen, 6 lowercase letters, an hyphen, 6 lowercase letters
const rawPwdGen = Gen.zip(cvc, cvc, hyphenGen, cvc, cvc, hyphenGen, cvc, cvc)
  .map((items) => items.join(''))

const pwdGen = Gen.zip(
  rawPwdGen,
  Gen.elementOf([5, 7, 12, 14, 19]),
  Gen.safeInteger({ min: 0, max: 9 }),
).flatMap(([pwd, digitSlot, digit]) => {
  // replace a slot around the hyphens or at the end with a digit
  const result = pwd.slice(0, digitSlot) + digit + pwd.slice(digitSlot + 1)

  return Gen.safeInteger({ min: 0, max: 19 })
    .filter((n) => n !== 6 && n !== 13 && n !== digitSlot)
    .map((uppercaseSlot) => {
      // replace a letter (not the hyphens nor the digit) with its uppercase version
      return result.slice(0, uppercaseSlot)
        + result[uppercaseSlot].toUpperCase()
        + result.slice(uppercaseSlot + 1)
    })
})

console.log(pwdGen.run())
// 'fiXsax-1ajgis-fuxmuk' - for example
```

## Demos

The project includes four interactive examples showcasing different ways `Gen` can be used to build generative experiences, from creative visual experiments to procedural content generation.

You can run any of them locally using the `examples` script, followed by the demo number:

```sh
npm run examples -- <1-4>
```

For example, `npm run examples -- 2` runs the Zalgo text demo.

1. **Joy Division - Unknown Pleasures**

   A generative recreation of the iconic album artwork by Joy Division. Inspired by [Point-Free's original Gen demo](https://www.pointfree.co/episodes/ep49-generative-art-part-1), it uses randomness to produce variations of the familiar waveform composition while keeping each result reproducible.

2. **Zalgo Text**

   Turn ordinary text into increasingly chaotic Zͧā̝͢l͔͚̔̏ͨgͪó̟̘̝͆ ̄̿teͭ͂̓͘͝xͨt̳ by appending randomly generated Unicode combining marks to each character. Experiment with four distortion levels (tame, low, medium, and high) to control just how corrupted the result becomes.

3. **Mondrian**

   Generate geometric compositions inspired by [Piet Mondrian's abstract paintings](https://www.google.com/search?udm=2&q=%C2%A0mondrian). Rectangular regions are recursively subdivided into smaller areas, then filled with a carefully constrained selection of colors to create compositions with varied proportions and balance.

4. **Rogue-like Dungeon**

   Generate classic [Rogue](https://en.wikipedia.org/wiki/Rogue_(video_game))-style dungeons in an 80 × 24 character grid. Rooms are distributed across a 3 × 3 layout, with randomized dimensions and positions, demonstrating how `Gen` can be used to build more complex procedural-generation algorithms.

## Randomness

A generator is executed using a `RandomNumberGenerator`. By default, `run()` uses the library's default random number generator. You can also explicitly select a source or pass your own:

```typescript
import {
  Gen,
  math,
  xoshiro128,
} from '@technicated/ts-gen'

// The default cryptographically secure source.
const secureValue = Gen.safeInteger().run()

// Math.random()-based source (not cryptographically secure).
const quickValue = Gen.safeInteger().run(math)

// Seeded xoshiro128++ source.
const reproducibleRng = xoshiro128(12345)
const reproducibleValue = Gen.safeInteger().run(reproducibleRng)
```

The library provides these built-in sources:

| Source | Description |
|---|---|
| `crypto(bufferSize?)` | Uses Web Crypto to produce cryptographically secure random values. |
| `math` | Uses `Math.random()`. It is not cryptographically secure. |
| `xoshiro128(seed?)` | A fast, seeded xoshiro128++ pseudorandom number generator. |
| `defaultRng` | This is the default source, and it uses `crypto()`. |

A seeded pseudorandom number generator produces the same sequence of values when initialized with the same seed. This is useful for reproducible examples, tests, and simulations.

Use `crypto` when cryptographic security is required. The `math` and `xoshiro128` sources are not cryptographically secure.

You can also provide a custom source by constructing a `RandomNumberGenerator` with a function that returns an unsigned 32-bit integer:

```typescript
// remember to return an uniformly distributed integer!
const customRng = new RandomNumberGenerator(() => {
  return Math.floor(Math.random() * 2 ** 32)
})

const value = Gen.safeInteger().run(customRng)
```

## Design

The library takes inspiration from functional programming and, in particular, [Point-Free's Swift Gen](https://github.com/pointfreeco/swift-gen).

A generator is a composable description of a random computation. Rather than immediately producing values, generators can be transformed and combined into larger generators, with the source of randomness threaded through their execution.

## Documentation

API documentation is maintained alongside the implementation using JSDoc. Consult the source declarations for details about each generator and combinator.

## Project status

In active development, almost stable.

## License

MIT
