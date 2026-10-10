import { Gen, RandomNumberGenerator } from '../../src'
import { defaultRng } from '../../src/lib/rngs'
import { Rect } from '../helpers'

const canvasRect = new Rect(0, 0, 600, 600)

enum SplitDirection { horizontal, vertical }

type Color = 'blue' | 'red' | 'white' | 'yellow'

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

const minDimension = 40
const minAreaPerLeaf = 9_000

const splitPercentages = [30, 40, 50, 60, 70] as const

type SplitPlan = {
  direction: SplitDirection
  percentage: number
  child1Leaves: number
  child2Leaves: number
  child1Rect: Rect
  child2Rect: Rect
}

function splitPlans(rect: Rect, leaves: number): SplitPlan[] {
  const plans: SplitPlan[] = []

  for (const direction of [SplitDirection.horizontal, SplitDirection.vertical]) {
    for (const percentage of splitPercentages) {
      const [child1Rect, child2Rect] = splitRect(rect, direction, percentage)

      // Both children must have enough room for their leaves.
      if (
        child1Rect.width < minDimension
        || child1Rect.height < minDimension
        || child2Rect.width < minDimension
        || child2Rect.height < minDimension
      ) {
        continue
      }

      for (let child1Leaves = 1; child1Leaves < leaves; child1Leaves++) {
        const child2Leaves = leaves - child1Leaves

        if (
          child1Rect.area < child1Leaves * minAreaPerLeaf
          || child2Rect.area < child2Leaves * minAreaPerLeaf
        ) {
          continue
        }

        plans.push({ direction, percentage, child1Leaves, child2Leaves, child1Rect, child2Rect })
      }
    }
  }

  return plans
}

function leafRegionGen(rect: Rect): Gen<Region> {
  return Gen.always({ case: 'leaf', rect, color: 'white' })
}

function colorBudgetGen(leafCount: number): Gen<Map<number, Color>> {
  const colors: Color[] = ['red', 'blue', 'yellow']

  if (colors.length > leafCount) {
    throw new Error('Color budget exceeds leaf count')
  }

  function go(availableIndices: number[], remainingColors: Color[]): Gen<Map<number, Color>> {
    if (remainingColors.length === 0) {
      return Gen.always(new Map<number, Color>())
    }

    return Gen.safeInteger({ min: 0, max: availableIndices.length - 1 }).flatMap((index) => {
      const leafIndex = availableIndices[index]!
      const color = remainingColors[0]!

      const nextIndices = availableIndices.filter((_, i) => i !== index)

      return go(nextIndices, remainingColors.slice(1)).map((assignments) => {
        const result = new Map(assignments)
        result.set(leafIndex, color)
        return result
      })
    })
  }

  return go(Array.from({ length: leafCount }, (_, i) => i), colors)
}

function colorRegion(region: Region, assignments: Map<number, Color>): Region {
  let leafIndex = 0

  function visit(region: Region): Region {
    switch (region.case) {
      case 'leaf': {
        const color = assignments.get(leafIndex++) ?? 'white'
        return { ...region, color }
      }

      case 'split': {
        return { ...region, child1: visit(region.child1), child2: visit(region.child2) }
      }
    }
  }

  return visit(region)
}

function regionGen(rect: Rect, leaves: number): Gen<Region> {
  if (leaves === 1) {
    return leafRegionGen(rect)
  }

  const plans = splitPlans(rect, leaves)

  if (plans.length === 0) {
    throw new Error(`Cannot split ${rect.width}x${rect.height} into ${leaves} leaves`)
  }

  return Gen.safeInteger({ min: 0, max: plans.length - 1 }).flatMap((index) => {
    const plan = plans[index]!

    return Gen.zip(
      regionGen(plan.child1Rect, plan.child1Leaves),
      regionGen(plan.child2Rect, plan.child2Leaves),
    ).map(([child1, child2]): Region => ({ case: 'split', rect, child1, child2 }))
  })
}

const svgGen: Gen<SVGSVGElement> = regionGen(canvasRect, 16).flatMap((mainRegion) => {
  return colorBudgetGen(16).map((assignments) => colorRegion(mainRegion, assignments))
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
