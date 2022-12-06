import { Text, View, StyleSheet, Alert } from 'react-native'
import { observer } from 'mobx-react-lite'
import { useStore } from '../stores/hooks'
import { activateKeepAwake, deactivateKeepAwake } from 'expo-keep-awake'
import Toast from 'react-native-root-toast'
import { Appbar, Switch } from 'react-native-paper'
import { useEffect, useState } from 'react'


const Setting = observer(() => {
  const settingStore = useStore('settingStore')
  const downloadingStore = useStore('downloadingStore')
  const [showDevInfo, setShowDevInfo] = useState(false)

  function handleKeepAwake(ifAwake: boolean) {
    settingStore.setKeepAwake(ifAwake)
    if (ifAwake) {
      activateKeepAwake().then(()=>{
        Toast.show('Keep awake On', {
          duration: Toast.durations.SHORT,
          position: Toast.positions.CENTER
        })
      })
      return
    }
    deactivateKeepAwake().then(()=>{
      Toast.show('Keep awake Off', {
        duration: Toast.durations.SHORT,
        position: Toast.positions.CENTER
      })
    })
  }
  
  return (
    <View>
      <Appbar.Header>
        <Appbar.Content title='Setting' />
      </Appbar.Header>

      <ItemSwitch title='Mute' value={settingStore.mute} setValue={(e)=>{
        settingStore.setMute(e)
        Alert.alert('Switch Mute', `If you'v opened a webpage, it is required to close and reopen webpage to make mute/unmute effective`, [
          {text: "Got it",}
        ])
      }} 
        describe='Mute video on web and video player'
      />

      <ItemSwitch title='PC Mode' value={settingStore.pcMode} setValue={(e)=>{
        settingStore.setPcMode(e)
        Alert.alert('Switch Mute', `If you'v opened a webpage, it is required to close and reopen webpage to make this mode effective`, [
          {text: "Got it"}
        ])
      }} 
        describe='To open webpage in PC version'
      />

      <ItemSwitch title='Prevent user-unfriendly ADs' value={settingStore.removeOnClick} setValue={(e)=>settingStore.setRemoveOnClick(e)} 
        describe='Normal ADs on web maintains'
      />

      <ItemSwitch title='Keep Awake' value={settingStore.keepAwake} setValue={(e)=>handleKeepAwake(e)}
        describe='Keep the screen always on'
      />

      <ItemSwitch title='Show Dev Info' value={showDevInfo} setValue={(e)=>setShowDevInfo(e)}
        describe='Show Dev Info'
      />

      {showDevInfo&&<View style={{padding: 10}}>
        {downloadingStore.downloadings.map((item, index)=>
          <Text key={index}>
            {item.ffmpegSessionId} / {item.progress} / {item.title}
          </Text>
        )}
      </View>}
    </View>
  )
})
export default Setting

const styles = StyleSheet.create({
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    padding: 10,
    margin: 10,
    borderRadius: 5
  }
})

function ItemSwitch(props: {
  value: boolean,
  setValue: (e:boolean)=>void,
  title: string,
  describe: string
}) {
  return (
    <View style={styles.listItem}>
      <View>
        <Text style={{fontSize: 17, fontWeight: 'bold'}}>{props.title}</Text>
        <Text>{props.describe}</Text>
      </View>
      <Switch 
        onValueChange={(e)=>props.setValue(e)}
        value={props.value}
      />
    </View>
  )
}