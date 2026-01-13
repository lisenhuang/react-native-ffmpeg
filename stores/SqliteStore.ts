import { action, makeObservable, observable } from "mobx"
import type { SQLiteDatabase } from "expo-sqlite"

type RowsLike<T = any> = {
  length: number
  _array: T[]
}

type ResultSetLike<T = any> = {
  rows: RowsLike<T>
} & Record<string, any>

type CallbackFunction<T = any> = (results: ResultSetLike<T>) => void
type ErrorCallbackFunction = (error: unknown) => void

export default class SqliteStore {
  constructor() {
    makeObservable(this)
  }

  @observable
  db:SQLiteDatabase|undefined

  @action
  setDb(db: SQLiteDatabase) {
    this.db = db
  }

  @action
  exec(sql: string, callback: CallbackFunction, errorCallback?: ErrorCallbackFunction) {
    const db = this.db
    if (!db) return

    ;(async () => {
      try {
        const normalized = sql.trim().toUpperCase()
        if (
          normalized.startsWith("SELECT") ||
          normalized.startsWith("PRAGMA") ||
          normalized.startsWith("WITH")
        ) {
          const rows = await db.getAllAsync<any>(sql)
          callback({ rows: { length: rows.length, _array: rows } })
        } else {
          const runResult = await db.runAsync(sql)
          callback({ rows: { length: 0, _array: [] }, ...runResult } as any)
        }
      } catch (error) {
        errorCallback?.(error)
      }
    })()
  }
}