import { Text, View, StyleSheet } from 'react-native'
import { observer } from 'mobx-react-lite'
import { useStore } from '../stores/hooks'
import { activateKeepAwake, deactivateKeepAwake } from 'expo-keep-awake'
import Toast from 'react-native-root-toast'
import { Appbar, Switch } from 'react-native-paper'


const Setting = observer(() => {
  const settingStore = useStore('settingStore')

  function handleKeepAwake(ifAwake: boolean) {
    settingStore.setKeepAwake(ifAwake)
    if (ifAwake) {
      activateKeepAwake().then(()=>{
        Toast.show('Keep awake On', {
          duration: Toast.durations.SHORT,
          position: Toast.positions.BOTTOM
        })
      })
      return
    }
    deactivateKeepAwake().then(()=>{
      Toast.show('Keep awake Off', {
        duration: Toast.durations.SHORT,
        position: Toast.positions.BOTTOM
      })
    })
  }
  
  return (
    <View>
      <Appbar.Header>
        <Appbar.Content title='Setting' />
      </Appbar.Header>

      <ItemSwitch title='Mute' value={settingStore.mute} setValue={(e)=>settingStore.setMute(e)} 
        describe='Mute video on web and video player'
      />

      <ItemSwitch title='PC Mode' value={settingStore.pcMode} setValue={(e)=>settingStore.setPcMode(e)} 
        describe='To open webpage in PC version'
      />

      <ItemSwitch title='Remove onClick at <a> tags' value={settingStore.removeOnClick} setValue={(e)=>settingStore.setRemoveOnClick(e)} 
        describe='To prevent user-unfriendly ADs'
      />

    <ItemSwitch title='Keep Awake' value={settingStore.keepAwake} setValue={(e)=>handleKeepAwake(e)}
        describe='Kepp the screen always on'
      />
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