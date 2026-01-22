import { describe, test, expect } from 'bun:test'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const projectRoot = resolve(import.meta.dir, '..')

describe('Project Setup', () => {
  test('package.json has required scripts', async () => {
    const pkg = await Bun.file(resolve(projectRoot, 'package.json')).json()

    expect(pkg.scripts.dev).toBe('bun run src/cli.ts')
    expect(pkg.scripts.build).toBe('bun build src/cli.ts --outdir dist --target bun')
    expect(pkg.scripts.test).toBe('bun test')
    expect(pkg.scripts.typecheck).toBe('tsc --noEmit')
  })

  test('package.json has required dependencies', async () => {
    const pkg = await Bun.file(resolve(projectRoot, 'package.json')).json()

    expect(pkg.dependencies.commander).toBeDefined()
    expect(pkg.dependencies.yaml).toBeDefined()
    expect(pkg.dependencies.zod).toBeDefined()
  })

  test('package.json has required devDependencies', async () => {
    const pkg = await Bun.file(resolve(projectRoot, 'package.json')).json()

    expect(pkg.devDependencies.typescript).toBeDefined()
    expect(pkg.devDependencies['@types/node']).toBeDefined()
  })

  test('tsconfig.json has strict mode enabled', async () => {
    const tsconfig = await Bun.file(resolve(projectRoot, 'tsconfig.json')).json()

    expect(tsconfig.compilerOptions.strict).toBe(true)
  })

  test('tsconfig.json has @/ path alias configured', async () => {
    const tsconfig = await Bun.file(resolve(projectRoot, 'tsconfig.json')).json()

    expect(tsconfig.compilerOptions.paths['@/*']).toEqual(['src/*'])
  })

  test('required directories exist', () => {
    const requiredDirs = [
      'src',
      'src/config',
      'src/sprint',
      'src/pipeline',
      'src/executor',
      'src/git',
      'src/templates',
      '__tests__',
      '__tests__/fixtures',
    ]

    for (const dir of requiredDirs) {
      expect(existsSync(resolve(projectRoot, dir))).toBe(true)
    }
  })

  test('.gitignore contains required entries', async () => {
    const gitignore = await Bun.file(resolve(projectRoot, '.gitignore')).text()

    expect(gitignore).toContain('node_modules')
    expect(gitignore).toContain('dist')
    expect(gitignore).toContain('.env')
    expect(gitignore).toContain('.bmad-orchestrator.lock')
    expect(gitignore).toContain('progress.txt')
  })

  test('cli.ts entry point exists', () => {
    expect(existsSync(resolve(projectRoot, 'src/cli.ts'))).toBe(true)
  })
})
