interface Point {
  x: number
  y: number
}

type Command = { case: 'move-to', point: Point } | { case: 'line-to', point: Point }

export class Path {
  private readonly commands: Command[] = []

  lineTo(x: number, y: number): void {
    this.commands.push({ case: 'line-to', point: { x, y } })
  }

  moveTo(x: number, y: number): void {
    this.commands.push({ case: 'move-to', point: { x, y } })
  }

  toSvgPathDrawAttr(): string {
    return this.commands.map((c) => {
      switch (c.case) {
        case 'move-to':
          return `M${c.point.x},${c.point.y}`
        case 'line-to':
          return `L${c.point.x},${c.point.y}`
      }
    }).join(', ')
  }
}
