import { Gen, RandomNumberGenerator } from '../../src'
import { defaultRng, math, xoshiro128 } from '../../src/lib/rngs'
import { Rect } from '../helpers'

const canvasRect = new Rect(0, 0, 600, 600)

const minDimension = 40
const minAreaPerLeaf = 5_000

type Color = 'blue' | 'red' | 'white' | 'yellow'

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

type SplitPlan = {
  direction: SplitDirection
  percentage: number
  child1Rect: Rect
  child2Rect: Rect
  child1Leaves: number
  child2Leaves: number
  weight: number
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

function splitPlans(rect: Rect, leaves: number): SplitPlan[] {
  const plans: SplitPlan[] = []

  for (const direction of [SplitDirection.horizontal, SplitDirection.vertical]) {
    for (const percentage of [30, 40, 50, 60, 70]) {
      const [child1Rect, child2Rect] = splitRect(rect, direction, percentage)

      if (
        child1Rect.width < minDimension
        || child1Rect.height < minDimension
        || child2Rect.width < minDimension
        || child2Rect.height < minDimension
      ) {
        continue
      }

      for (let child1Leaves = 1; child1Leaves < leaves; child1Leaves += 1) {
        const child2Leaves = leaves - child1Leaves

        if (
          child1Rect.area < child1Leaves * minAreaPerLeaf
          || child2Rect.area < child2Leaves * minAreaPerLeaf
        ) {
          continue
        }

        const child1AreaShare = child1Rect.area / rect.area
        const leafShare = child1Leaves / leaves

        // Prefer distributing leaves roughly in proportion to area,
        // while allowing some asymmetry.
        const allocationWeight = Math.max(
          1,
          Math.round(10 / (1 + 4 * Math.abs(child1AreaShare - leafShare))),
        )

        // Prefer vertical splits in wide regions and horizontal
        // splits in tall regions, without making them deterministic.
        const aspectRatio = rect.width / rect.height
        const directionWeight = (direction === SplitDirection.vertical)
          ? Math.max(1, Math.round(3 * aspectRatio))
          : Math.max(1, Math.round(3 / aspectRatio))

        // Slightly prefer asymmetric divisions.
        const positionWeight = percentage === 50 ? 1 : 2

        plans.push({
          direction,
          percentage,
          child1Rect,
          child2Rect,
          child1Leaves,
          child2Leaves,
          weight: allocationWeight * directionWeight * positionWeight,
        })
      }
    }
  }

  return plans
}

function splitPlanGen(rect: Rect, leaves: number): Gen<SplitPlan> {
  const plans = splitPlans(rect, leaves)

  if (plans.length === 0) {
    throw new Error(`Cannot split ${rect.width}×${rect.height} into ${leaves} leaves`)
  }

  return Gen.frequency(
    ...plans.map((plan) => [plan.weight, Gen.always(plan)] as const),
  )
}

// ----------

function geometryGen(rect: Rect, leaves: number): Gen<Region> {
  if (leaves === 1) {
    return Gen.always<Region>({ case: 'leaf', rect, color: 'white' })
  }

  return splitPlanGen(rect, leaves).flatMap((plan) =>
    Gen.zip(
      geometryGen(plan.child1Rect, plan.child1Leaves),
      geometryGen(plan.child2Rect, plan.child2Leaves),
    ).map(([child1, child2]): Region => ({ case: 'split', rect, child1, child2 })),
  )
}

// ----------

function leafRects(region: Region): Rect[] {
  switch (region.case) {
    case 'leaf': {
      return [region.rect]
    }

    case 'split':{
      return [
        ...leafRects(region.child1),
        ...leafRects(region.child2),
      ]
    }
  }
}

function weightedLeafIndexGen(rects: Rect[], available: number[]): Gen<number> {
  const maxArea = Math.max(...available.map((i) => rects[i]!.area))

  return Gen.frequency(
    ...available.map((index): [number, Gen<number>] => [
      Math.max(1, Math.round(10 * rects[index]!.area / maxArea)),
      Gen.always(index),
    ]),
  )
}

function colorAssignmentsGen(rects: Rect[]): Gen<Map<number, Color>> {
  const maxColored = Math.max(1, Math.floor(rects.length * 0.35))

  const colorGen: Gen<Color> = Gen.frequency(
    [1, Gen.always<Color>('red')],
    [1, Gen.always<Color>('blue')],
    [1, Gen.always<Color>('yellow')],
  )

  function choose(
    count: number,
    available: number[],
    assignments: Map<number, Color>,
  ): Gen<Map<number, Color>> {
    if (count === 0) {
      return Gen.always(assignments)
    }

    return weightedLeafIndexGen(rects, available).flatMap((index) =>
      colorGen.flatMap((color) => {
        const remaining = available.filter((i) => i !== index)
        const next = new Map(assignments)
        next.set(index, color)

        return choose(count - 1, remaining, next)
      }),
    )
  }

  return Gen.safeInteger({ min: 1, max: maxColored }).flatMap((count) =>
    choose(count, rects.map((_, index) => index), new Map()),
  )
}

function applyColors(region: Region, assignments: Map<number, Color>): Region {
  let index = 0

  function visit(node: Region): Region {
    switch (node.case) {
      case 'leaf': {
        const color = assignments.get(index++) ?? 'white'
        return { ...node, color }
      }

      case 'split':
        return {
          ...node,
          child1: visit(node.child1),
          child2: visit(node.child2),
        }
    }
  }

  return visit(region)
}

// ----------

function regionGen(rect: Rect, leaves: number): Gen<Region> {
  return geometryGen(rect, leaves).flatMap((region) => {
    const rects = leafRects(region)

    return colorAssignmentsGen(rects).map((assignments) =>
      applyColors(region, assignments),
    )
  })
}

// ----------

const svgGen: Gen<SVGSVGElement> = Gen.safeInteger({ min: 12, max: 22 })
  .flatMap((leaves) => regionGen(canvasRect, leaves))
  .retry() // since we have a generator which throws
  .map((mainRegion) => {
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

let xoshiroSeed = 0

const seedInput = document.querySelector<HTMLInputElement>('#xoshiro-seed-inp')!

seedInput.addEventListener('change', function () {
  const newValue = parseInt(this.value)
  if (Number.isSafeInteger(newValue)) xoshiroSeed = newValue
})

document.querySelectorAll<HTMLInputElement>('input[name="rng"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    seedInput.disabled = radio.value !== 'xoshiro'
  })
})

document.querySelector<HTMLInputElement>('#xoshiro-seed-inp')!.addEventListener('change', function () {
  const newValue = parseInt(this.value)
  if (Number.isSafeInteger(newValue)) xoshiroSeed = newValue
})

document.querySelector<HTMLButtonElement>('#run-btn')!.addEventListener('click', () => {
  const rng = document.querySelector<HTMLInputElement>('input[name="rng"]:checked')?.value

  if (rng === 'crypto') {
    draw(defaultRng)
  } else if (rng === 'math') {
    draw(math)
  } else if (rng === 'xoshiro') {
    draw(xoshiro128(xoshiroSeed))
  } else {
    alert(`Invalid rng selected: '${rng}'`)
  }
})

const div = document.querySelector<HTMLCanvasElement>('#container')!
const lastRunType = document.querySelector('#last-run-type')!

function draw(rng: RandomNumberGenerator): void {
  try {
    const svg = svgGen.run(rng)

    for (const child of div.children) {
      div.removeChild(child)
    }

    div.appendChild(svg)

    if (rng === defaultRng) {
      lastRunType.textContent = 'crypto'
    } else if (rng === math) {
      lastRunType.textContent = 'math'
    } else {
      lastRunType.textContent = `xoshiro (seed: ${xoshiroSeed})`
    }
  } catch (err) {
    alert('Cannot generate: ' + err)
  }
}

draw(defaultRng)
