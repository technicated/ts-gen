import { Gen } from '../../src'

console.log('todo')

const WIDTH = 80
const HEIGHT = 24

// ----------  TYPES  ----------------------------------------------------------

interface Position {
  x: number
  y: number
}

interface Room {
  position: Position
  size: Size
}

interface Size {
  width: number
  height: number
}

// ----------  END TYPES  ------------------------------------------------------

const boxSize: Size = {
  width: Math.floor(WIDTH / 3),
  height: Math.floor(HEIGHT / 3),
}

const minRoomSize: Size = {
  width: 4,
  height: 4,
}

const maxRoomSize: Size = {
  width: boxSize.width - 2,
  height: boxSize.height - 2,
}

const leftOutRoomsGen = Gen.safeInteger({ min: 0, max: 8 })
  .arrayOfLength(Gen.safeInteger({ min: 0, max: 4 }))
  .map((arr) => [...new Set(arr)])

const roomGen = Gen.zip(
  Gen.safeInteger({ min: minRoomSize.width, max: maxRoomSize.width }),
  Gen.safeInteger({ min: minRoomSize.height, max: maxRoomSize.height }),
).map(([width, height]): Room => {
  const x = 1 + Gen.safeInteger({ min: 0, max: boxSize.width - width - 2 }).run()
  const y = 1 + Gen.safeInteger({ min: 0, max: boxSize.height - height - 2 }).run()

  return {
    position: { x, y },
    size: { width, height },
  }
})

const room = roomGen.run()

function drawRoom(room: Room): string {
  console.log({ debug: room })

  let result = ''

  for (let y = 0; y < boxSize.height; y += 1) {
    for (let x = 0; x < boxSize.width; x += 1) {
      if (y < room.position.y) {
        result += ' '
      } else if (y === room.position.y) {
        if (x < room.position.x) {
          result += ' '
        } else if (x === room.position.x) {
          result += '-'
        } else if (x === room.position.x + room.size.width - 1) {
          result += '-'
        } else if (x >= room.position.x + room.size.width) {
          result += ' '
        } else {
          result += '-'
        }
      } else if (y === room.position.y + room.size.height - 1) {
        if (x < room.position.x) {
          result += ' '
        } else if (x === room.position.x) {
          result += '-'
        } else if (x === room.position.x + room.size.width - 1) {
          result += '-'
        } else if (x >= room.position.x + room.size.width) {
          result += ' '
        } else {
          result += '-'
        }
      } else if (y >= room.position.y + room.size.height) {
        result += ' '
      } else {
        if (x < room.position.x) {
          result += ' '
        } else if (x === room.position.x) {
          result += '|'
        } else if (x === room.position.x + room.size.width - 1) {
          result += '|'
        } else if (x >= room.position.x + room.size.width) {
          result += ' '
        } else {
          result += '.'
        }
      }
    }

    result += '\n'
  }

  return result
}

const term = document.querySelector<HTMLPreElement>('#term')!
term.textContent = drawRoom(room)
