import { Gen, RandomNumberGenerator } from '../../src'
import { defaultRng } from '../../src/lib/rngs'
import { Rect } from '../helpers'

const canvasRect = new Rect(0, 0, 600, 600)

const colors = ['black', 'blue', 'red', 'white', 'yellow'] as const
type Color = (typeof colors)[number]

enum SplitDirection { horizontal, vertical }

type Region = { case: 'leaf', rect: Rect, color: Color }
  | { case: 'split', rect: Rect, child1: Region, child2: Region }

function visitLeafs(region: Region, operation: (rect: Rect, color: Color) => void): void {
  switch (region.case) {
    case 'split': {
      visitLeafs(region.child1, operation)
      visitLeafs(region.child2, operation)
      break
    }
    case 'leaf': {
      operation(region.rect, region.color)
      break
    }
  }
}

function splitRect(rect: Rect, direction: SplitDirection, percentage: number): [Rect, Rect] {
  switch (direction) {
    case SplitDirection.horizontal: {
      const height1 = Math.round(rect.height * percentage / 100)
      const height2 = rect.height - height1
      const rect1 = new Rect(rect.x, rect.y, rect.width, height1)
      const rect2 = new Rect(rect.x, rect.y + height1, rect.width, height2)
      return [rect1, rect2]
    }
    case SplitDirection.vertical: {
      const width1 = Math.round(rect.width * percentage / 100)
      const width2 = rect.width - width1
      const rect1 = new Rect(rect.x, rect.y, width1, rect.height)
      const rect2 = new Rect(rect.x + width1, rect.y, width2, rect.height)
      return [rect1, rect2]
    }
  }
}

const colorGen: Gen<Color> = Gen.frequency(
  [1, Gen.always('white')],
  [1, Gen.elementOf(colors).compactMap((c) => c)],
)

function leafRegionGen(rect: Rect): Gen<Region> {
  return colorGen.map((color): Region => ({ case: 'leaf', rect, color }))
}

function splitRegionGen(rect: Rect): Gen<Region> {
  const splitDirectionGen: Gen<SplitDirection> = (() => {
    if (rect.width / rect.height > 5) return Gen.always(SplitDirection.vertical)
    if (rect.height / rect.width > 5) return Gen.always(SplitDirection.horizontal)

    return Gen.bool.map((isHorizontal) =>
      isHorizontal ? SplitDirection.horizontal : SplitDirection.vertical,
    )
  })()

  return Gen.zip(
    splitDirectionGen,
    Gen.safeInteger({ min: 20, max: 80 }),
  ).map(([splitDirection, percentage]) => {
    return splitRect(rect, splitDirection, percentage)
  }).filter(([rect1, rect2]) => {
    return rect1.width > 20 && rect1.height > 20 && rect2.width > 20 && rect2.height > 20
  }).flatMap(([rect1, rect2]) => {
    return Gen.zip(regionGen(rect1), regionGen(rect2))
      .map(([child1, child2]): Region => ({ case: 'split', rect, child1, child2 }))
  })
}

function regionGen(rect: Rect): Gen<Region> {
  if (rect.area < 3000) {
    // small rectangle, force stop
    return leafRegionGen(rect)
  }

  if (rect.area > 50000) {
    // big rectangle, force split
    return splitRegionGen(rect)
  }

  return Gen.bool.flatMap((shouldSplit) => {
    if (shouldSplit) {
      return splitRegionGen(rect)
    } else {
      return leafRegionGen(rect)
    }
  })
}

const svgGen: Gen<SVGSVGElement> = regionGen(canvasRect).filter((mainRegion) => {
  let counter = 0
  visitLeafs(mainRegion, () => counter += 1)
  return 10 < counter && counter < 30
}).map((mainRegion) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')

  svg.setAttribute(
    'viewBox',
    `${canvasRect.minX} ${canvasRect.minY} ${canvasRect.width} ${canvasRect.height}`,
  )

  svg.style.border = '1px solid red'
  svg.style.backgroundColor = 'black'
  svg.style.width = `${canvasRect.width}px`
  svg.style.height = `${canvasRect.height}px`

  visitLeafs(mainRegion, (rect, color) => {
    const insetRect = rect.insetBy(8, 8)
    const svgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    svgRect.setAttribute('x', `${insetRect.x}`)
    svgRect.setAttribute('y', `${insetRect.y}`)
    svgRect.setAttribute('width', `${insetRect.width}`)
    svgRect.setAttribute('height', `${insetRect.height}`)
    svgRect.style.fill = color
    svg.append(svgRect)
    console.log(rect, color)
  })

  return svg
})

document.querySelector<HTMLButtonElement>('#crypto-rng-btn')!.addEventListener('click', () => {
  draw(defaultRng)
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
