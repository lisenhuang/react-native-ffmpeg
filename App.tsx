import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { NavigationContainer } from '@react-navigation/native'
import { observer } from 'mobx-react-lite'
import Webpage from './screens/Webpage'
import Download from './screens/Download'
import VideoPlayer from './screens/VideoPlayer'
import SqliteTest from './screens/SQLiteTest'
import { useEffect, useState } from 'react'
import { useStore } from './stores/hooks'
import * as SQLite from 'expo-sqlite'
import { Downloaded } from './stores/DownloadedStore'
import { RootSiblingParent } from 'react-native-root-siblings'
import { StatusBar } from 'react-native'
import { LogBox } from 'react-native'
import Setting from './screens/Setting'
import Dev from './screens/Dev'
import { Provider as PaperProvider, BottomNavigation } from 'react-native-paper'
import "./i18n.config"
import { useTranslation } from "react-i18next"

LogBox.ignoreAllLogs()

const Tab = createBottomTabNavigator()
const Stack = createNativeStackNavigator()
const App = observer(() => {
  const sqliteStore = useStore('sqliteStore')
  const downloadedStore = useStore('downloadedStore')
  const themeStore = useStore('themeStore')

  useEffect(()=>{
    if (!sqliteStore.db) {
      SQLite.openDatabaseAsync('db4.db')
        .then((db) => {
          sqliteStore.setDb(db)
        })
        .catch((error) => {
          console.error('openDatabaseAsync error', error)
        })
      return
    }
    sqliteStore.exec(`PRAGMA table_info(videos)`, (results)=>{
      if (0===results.rows.length) {
        sqliteStore.exec(`CREATE TABLE IF NOT EXISTS videos (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT,
          videoLocalUrl TEXT,
          coverImg TEXT,
          dlDate INTEGER,
          sizeBytes INTEGER,
          duration INTEGER,
          webUrl TEXT,
          videoRemoteUrl TEXT,
          favorite INTEGER
        )`, (results)=>{
          console.log('init create table', results)
        })
      }
    })
    sqliteStore.exec('SELECT * FROM videos ORDER BY id DESC', results=>{
      const _array = JSON.parse(JSON.stringify(results.rows._array))
      let _downloadeds:Downloaded[] = []
      for (const item of _array || []) {
        _downloadeds.push({
          title: item.title, 
          dlDate: item.dlDate, 
          sizeBytes: item.sizeBytes, 
          duration: item.duration, 
          coverImg: item.coverImg, 
          videoLocalUrl: item.videoLocalUrl,
          webUrl: item.webUrl,
          videoRemoteUrl: item.videoRemoteUrl,
          favorite: item.favorite
        })
      }
      downloadedStore.setDownloadeds(_downloadeds)
    })
  }, [Boolean(sqliteStore.db)])

  return (
    <PaperProvider theme={themeStore.theme}>
      <RootSiblingParent>
        <StatusBar barStyle={themeStore.dark?'light-content':'dark-content'} />
        <NavigationContainer>
          <Stack.Navigator>
            {/* <Stack.Screen name="sqlite-test" component={SqliteTest} /> */}
            {/* <Stack.Screen name="dev" component={Dev} /> */}
            {/* <Stack.Screen name="TabsView" component={Home} options={{headerShown: false}} /> */}
            <Stack.Screen name="TabsView" component={HomePaper} options={{headerShown: false}} />
            <Stack.Screen name="video-player" component={VideoPlayer} options={{headerShown: false}} />
          </Stack.Navigator>
        </NavigationContainer>
      </RootSiblingParent>
    </PaperProvider>
  );
})
export default App

function Home() {
  return (
    <Tab.Navigator>
      <Tab.Screen name='Webpage' component={Webpage} />
      <Tab.Screen name="Downloads" component={Download} />
      <Tab.Screen name="Setting" component={Setting} />
    </Tab.Navigator>
  )
}

function HomePaper() {
  const { t } = useTranslation()
  const [index, setIndex] = useState(0);
  const [routes] =  useState([
    { key: 'webpage', title: t('WEB_PAGE'), focusedIcon: 'web' },
    { key: 'download', title: t('DOWNLOADS'), focusedIcon: 'download-circle' },
    { key: 'setting', title: t('SETTINGS'), focusedIcon: 'cog' },
    // { key: 'dev', title: 'Dev', focusedIcon: 'hammer-wrench' },
  ]);

  const renderScene = BottomNavigation.SceneMap({
    webpage: Webpage,
    download: Download,
    setting: Setting,
    dev: Dev
  });

  return (
    <BottomNavigation
      navigationState={{ index, routes }}
      onIndexChange={setIndex}
      renderScene={renderScene}
      safeAreaInsets={{bottom: 16}}
    />
  )
}