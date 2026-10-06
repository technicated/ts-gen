import { Gen } from '../../src'

const zalgoCharGen = Gen.safeInteger({ min: 0x300, max: 0x36f }).map((n) => String.fromCodePoint(n))

const makeZalgo = (intensity: number): Gen<string> => {
  return zalgoCharGen
    .arrayOfLength(Gen.safeInteger({ min: 0, max: intensity }))
    .map((pieces) => pieces.join(''))
}

const tameZalgo = makeZalgo(1)
const lowZalgo = makeZalgo(5)
const mediumZalgo = makeZalgo(10)
const highZalgo = makeZalgo(20)

function zalgoify(zalgoGen: Gen<string>): ((str: string) => Gen<string>) {
  return (str) => {
    return new Gen((rng) => {
      return [...str].map((char) => char + zalgoGen.run(rng)).join('')
    })
  }
}

const tameZalgoify = zalgoify(tameZalgo)
const lowZalgoify = zalgoify(lowZalgo)
const mediumZalgoify = zalgoify(mediumZalgo)
const highZalgoify = zalgoify(highZalgo)

let activeZalgoify = tameZalgoify

const input = document.querySelector<HTMLTextAreaElement>('#input')!
const output = document.querySelector<HTMLTextAreaElement>('#output')!

input.addEventListener('input', function () {
  output.value = activeZalgoify(input.value).run()
})

document.querySelectorAll<HTMLInputElement>('.zalgo-radio').forEach((el) => {
  el.addEventListener('change', function () {
    switch (this.value) {
      case 'tame': {
        activeZalgoify = tameZalgoify
        break
      }
      case 'low': {
        activeZalgoify = lowZalgoify
        break
      }
      case 'medium': {
        activeZalgoify = mediumZalgoify
        break
      }
      case 'high': {
        activeZalgoify = highZalgoify
        break
      }
    }

    output.value = activeZalgoify(input.value).run()
  })
})

document.querySelector<HTMLTextAreaElement>('#re-run-btn')!.addEventListener('click', () => {
  output.value = activeZalgoify(input.value).run()
})
