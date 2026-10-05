import { readdirSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const example = process.argv[2]

if (!example) {
  console.error('Usage: npm run examples -- <number>')
  process.exit(1)
}

const number = Number.parseInt(example, 10)

if (Number.isNaN(number)) {
  console.error(`Specified value "${example}" is not a number.`)
  process.exit(1)
}

const prefix = `${String(number).padStart(2, '0')}-`

const examplesDirectory = fileURLToPath(
  new URL('./examples/', import.meta.url),
)

const exampleDirectoryName = readdirSync(examplesDirectory)
  .filter((entry) => entry.startsWith(prefix))
  .find((entry) => statSync(resolve(examplesDirectory, entry)).isDirectory())

if (!exampleDirectoryName) {
  console.error(`Example ${number} not found.`)
  process.exit(1)
}

const exampleDirectory = resolve(
  examplesDirectory,
  exampleDirectoryName,
)

const server = await createServer({
  root: exampleDirectory,
  server: {
    open: true,
  },
})

await server.listen()

server.printUrls()

const shutdown = async () => {
  await server.close()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
