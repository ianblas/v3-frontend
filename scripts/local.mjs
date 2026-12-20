// Build and serve the UI and API on a single loopback origin.
import { spawnSync, spawn } from 'node:child_process'
import { resolve } from 'node:path'
const npm = process.env.npm_execpath
const build = spawnSync(process.execPath, [npm, 'run', 'build'], { stdio: 'inherit' })
if (build.status !== 0) process.exit(build.status || 1)
const child = spawn('go', ['run', '.'], {
  cwd: process.env.TXSTREET_PROCESSOR_DIR || '../v3-processor',
  stdio: 'inherit',
  env: {
    ...process.env,
    TXSTREET_HOST: '127.0.0.1',
    PORT: process.env.TXSTREET_PORT || '5185',
    TXSTREET_WEB_DIR: resolve('dist'),
  },
})
child.on('error', (error) => {
  console.error('Could not start processor. Install Go 1.26+.', error.message)
  process.exitCode = 1
})
child.on('exit', (code) => {
  process.exitCode = code ?? 0
})
