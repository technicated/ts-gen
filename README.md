# @technicated/ts-gen

A functional, composable random value generation library for TypeScript.

Build complex random generators by combining smaller ones. Transform generated values, compose dependent generators, and control the source of randomness.

Inspired by [Point-Free's Swift Gen library](https://github.com/pointfreeco/swift-gen).

## Features

- **Composable by design:** build generators with `map`, `flatMap`, `zip`, `sequence`, and `traverse`.
- **Primitive and Unicode generators:** generate booleans, numbers, safe integers, ASCII and Latin-1 characters, letters, digits, code points, and Unicode scalar values.
- **Collection generators:** generate arrays, objects, sets, shuffled collections, and randomly selected elements.
- **Useful combinators:** filter or transform generated values, retry failed generation, and select generators using weighted probabilities.
- **Pluggable randomness:** use Web Crypto, `Math.random()`, or a seeded xoshiro128++ pseudorandom number generator.

## Installation

```bash
npm install @technicated/ts-gen
```

## Getting started

```typescript
import { Gen } from '@technicated/ts-gen'

const age = Gen.safeInteger()

console.log(age.run())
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
const user = Gen.elementOf(['dog', 'cat', 'none'])
  .flatMap((pet) => {
    switch (pet) {
      case 'dog':
        return Gen.safeInteger().map((age) => ({
          pet,
          age,
          name: Gen.always('Dog owner'),
        }))
      case 'cat':
        return Gen.safeInteger().map((age) => ({
          pet,
          age,
          name: Gen.always('Cat owner'),
        }))
      case 'none':
        return Gen.always({
          pet,
          age: null,
          name: 'No pets',
        })
    }
  })

console.log(user.run())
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
| `Gen.unicodeScalarValue(bounds)` | Generates a Unicode scalar value within the specified bounds. |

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

## Randomness

A generator is executed using a `RandomNumberGenerator`. By default, `run()` uses the library's default random number generator. You can also explicitly select a source or pass your own:

```typescript
import {
  Gen,
  RandomNumberGenerator,
  xoshiro128,
} from '@technicated/ts-gen'

// The default cryptographically secure source.
const secureValue = Gen.safeInteger().run()

// Math.random()-based source (not cryptographically secure).
const quickValue = Gen.safeInteger().run(RandomNumberGenerator.math)

// Seeded xoshiro128++ source.
const reproducibleRng = xoshiro128(12345)
const reproducibleValue = Gen.safeInteger().run(reproducibleRng)
```

The library provides these built-in sources:

| Source | Description |
|---|---|
| `crypto` | Uses Web Crypto to produce cryptographically secure random values. This is the default source. |
| `math` | Uses `Math.random()`. It is not cryptographically secure. |
| `xoshiro128(seed?)` | A fast, seeded xoshiro128++ pseudorandom number generator. |

A seeded pseudorandom number generator produces the same sequence of values when initialized with the same seed. This is useful for reproducible examples, tests, and simulations.

Use `crypto` when cryptographic security is required. The `math` and `xoshiro128` sources are not cryptographically secure.

You can also provide a custom source by constructing a `RandomNumberGenerator` with a function that returns an unsigned 32-bit integer:

```typescript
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

[Add the current project status here: experimental, in active development, stable, etc.]

## License

[Add the chosen license here.]
