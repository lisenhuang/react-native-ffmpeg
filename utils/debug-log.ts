import { getBuildEnv } from './build-env'

export type DebugLogEntry = {
  time: string
  message: string
}

const MAX_ENTRIES = 200
const logs: DebugLogEntry[] = []

function isDevBuild(): boolean {
  return getBuildEnv() === 'dev'
}

/**
 * Append a debug log entry. Only records when BUILD_ENV === 'dev'.
 * Also forwards to console.log for Metro visibility.
 */
export function debugLog(tag: string, ...args: unknown[]) {
  if (!isDevBuild()) return
  const message = `[${tag}] ${args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')}`
  console.log(message)
  logs.push({
    time: new Date().toISOString(),
    message,
  })
  if (logs.length > MAX_ENTRIES) {
    logs.splice(0, logs.length - MAX_ENTRIES)
  }
}

/** Get all debug log entries (newest last). */
export function getDebugLogs(): DebugLogEntry[] {
  return logs
}

/** Get all debug logs as a single copyable string. */
export function getDebugLogsText(): string {
  if (logs.length === 0) return 'No logs'
  return logs.map(e => `${e.time}  ${e.message}`).join('\n')
}

/** Clear all debug logs. */
export function clearDebugLogs() {
  logs.length = 0
}
