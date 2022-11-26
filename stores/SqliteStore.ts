import { action, makeObservable, observable } from "mobx"
import { SQLError, SQLiteCallback, SQLResultSet, WebSQLDatabase } from "expo-sqlite"

type CallbackFunction = (results: SQLResultSet) => void
type ErrorCallbackFunction = (error: SQLError) => void

export default class SqliteStore {
  constructor() {
    makeObservable(this)
  }

  @observable
  db:WebSQLDatabase|undefined

  @action
  setDb(db: WebSQLDatabase) {
    this.db = db
  }

  @action
  exec(sql: string, callback: CallbackFunction, errorCallback?: ErrorCallbackFunction) {
    this.db?.transaction((tx) => {
      tx.executeSql(sql, [], (_, results) => {
        callback(results)
      }, (_, error)=>{
        errorCallback?.(error)
        return true
      })
    })
  }
}