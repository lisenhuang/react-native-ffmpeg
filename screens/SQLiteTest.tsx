import { Button, View } from "react-native"
import * as SQLite from 'expo-sqlite'
import { useEffect, useState } from "react"
import { observer } from "mobx-react-lite"
import { useStore } from "../stores/hooks"

const SqliteTest = observer(() => {
  const sqliteStore = useStore('sqliteStore')

  useEffect(()=>{
    if (!sqliteStore.db) {
      SQLite.openDatabaseAsync('a.db').then((db) => {
        sqliteStore.setDb(db)
      }).catch((error) => {
        console.error('openDatabaseAsync error', error)
      })
      return
    }
  }, [Boolean(sqliteStore.db)])

  return (
    <View style={{flex: 1, alignItems: "center", justifyContent: "center"}}>
      <Button
        title="Insert"
        onPress={()=>{
          const title = `'aa'bbcc`.replaceAll(`'`, `"`)
          // alert(title); return
          sqliteStore.exec(`
            INSERT INTO videos (title, videoLocalUrl)
            VALUES ('${title}', 'videoLocalUrl')
          `, (results)=>{
            alert(`get result ${JSON.stringify(results)}`)
          }, (error)=>{
            alert(error)
          })
        }}
      />
      <Button
        title="Update"
        onPress={()=>{
          
        }}
      />

      <Button
        title="Read"
        onPress={()=>{
          sqliteStore.exec('SELECT * from videos', (results)=>{
            alert(`get result ${JSON.stringify(results)}`)
          })
        }}
      />

      <Button
        title="Delete"
        onPress={()=>{
          
        }}
      />

      <Button
        title="Delete All"
        onPress={()=>{
          sqliteStore.exec(`DELETE FROM videos`, (results)=>{
            alert(`get result ${JSON.stringify(results)}`)
          })
        }}
      />

      <Button
        title="Create Table"
        onPress={()=>{
          sqliteStore.exec(`CREATE TABLE IF NOT EXISTS videos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT,
            videoLocalUrl TEXT,
            coverImage TEXT
          )`, (results)=>{
            alert(`get result ${JSON.stringify(results)}`)
          })
        }}
      />

      <Button
        title="Add column for Table"
        onPress={()=>{
          sqliteStore.exec(`ALTER TABLE videos
          ADD coverImage TEXT`, (results)=>{
            alert(`get result ${JSON.stringify(results)}`)
          })
        }}
      />

      <Button
        title="Table info"
        onPress={()=>{
          sqliteStore.exec(`PRAGMA table_info(videos)`, (results)=>{
            alert(`get result ${JSON.stringify(results)}`)
          })
        }}
      />
    </View>
  )
})
export default SqliteTest

function time() {
  return new Date().toLocaleTimeString()
}