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
import { Provider as PaperProvider, BottomNavigation, DefaultTheme } from 'react-native-paper'

LogBox.ignoreAllLogs()

export const primaryColor = '#FF9100'

const CustomTheme = {
  ...DefaultTheme,
  roundness: 2,
  colors: {
    ...DefaultTheme.colors,
    primary: primaryColor,
    accent: primaryColor,
  },
}

const Tab = createBottomTabNavigator()
const Stack = createNativeStackNavigator()
const App = observer(() => {
  const sqliteStore = useStore('sqliteStore')
  const downloadedStore = useStore('downloadedStore')
  useEffect(()=>{
    if (!sqliteStore.db) {
      const db = SQLite.openDatabase('db4.db')
      sqliteStore.setDb(db)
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
    <PaperProvider theme={CustomTheme}>
      <RootSiblingParent>
        <StatusBar barStyle="dark-content"/>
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
  const [index, setIndex] = useState(0);
  const [routes] =  useState([
    { key: 'webpage', title: 'Webpage', icon: 'web' },
    { key: 'download', title: 'Downloads', icon: 'download-circle' },
    { key: 'setting', title: 'Setting', icon: 'cog' },
    // { key: 'dev', title: 'Dev', icon: 'hammer-wrench' },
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