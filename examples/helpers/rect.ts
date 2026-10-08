export class Rect {
  constructor(
    public readonly x: number,
    public readonly y: number,
    public readonly width: number,
    public readonly height: number,
  ) {}

  get area(): number {
    return this.width * this.height
  }

  get minX(): number {
    return this.x
  }

  get maxX(): number {
    return this.x + this.width
  }

  get minY(): number {
    return this.y
  }

  get maxY(): number {
    return this.y + this.height
  }

  insetBy(dx: number, dy: number): Rect {
    return new Rect(
      this.minX + dx / 2,
      this.minY + dy / 2,
      this.width - dx,
      this.height - dy,
    )
  }
}
