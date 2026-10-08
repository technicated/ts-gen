import { Gen, RandomNumberGenerator } from '../../src'
import { defaultRng } from '../../src/lib/rngs'
import { Rect } from '../helpers'

const canvasRect = new Rect(0, 0, 600, 600)

type Region = { case: 'leaf', color: 'r' | 'g' | 'b' | 'w', d: number }
  | { case: 'split', direction: 'h' | 'v', position: number, child1: Region, child2: Region, d: number }

const colorGen = Gen.elementOf(['r', 'g', 'b', 'w'] as const).map((c) => c || 'w')

let debugNum = 1

function splitRegionGen(depth: number): Gen<Region> {
  return Gen.zip(
    Gen.bool.map((isHorizontal) => isHorizontal ? 'h' : 'v'),
    Gen.safeInteger({ min: 10, max: 90 }),
    regionGen(depth + 1),
    regionGen(depth + 1),
  ).map(([direction, position, child1, child2]): Region => ({
    case: 'split',
    direction,
    position,
    child1,
    child2,
    d: debugNum++,
  }))
}

const leafRegionGen: Gen<Region> = colorGen.map((color): Region => ({ case: 'leaf', color, d: debugNum++ }))

function regionGen(depth: number = 0): Gen<Region> {
  if (depth === 0) return splitRegionGen(depth)
  if (depth === 10) return leafRegionGen

  const splitWeight = 10 - depth
  const leafWeight = depth

  return Gen.frequency([splitWeight, Gen.always(true)], [leafWeight, Gen.always(false)]).flatMap((isSplit) => {
    if (isSplit) {
      return splitRegionGen(depth)
    } else {
      return leafRegionGen
    }
  })
}

const svgGen: Gen<SVGSVGElement> = regionGen().map((mainRegion) => {
  debugger
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')

  svg.setAttribute(
    'viewBox',
    `${canvasRect.minX} ${canvasRect.minY} ${canvasRect.width} ${canvasRect.height}`,
  )

  svg.style.border = '1px solid red'
  svg.style.backgroundColor = 'black'
  svg.style.width = `${canvasRect.width}px`
  svg.style.height = `${canvasRect.height}px`

  return svg
})

const div = document.querySelector<HTMLCanvasElement>('#container')!

function draw(rng: RandomNumberGenerator): void {
  const svg = svgGen.run(rng)

  for (const child of div.children) {
    div.removeChild(child)
  }

  div.appendChild(svg)
}

draw(defaultRng)
