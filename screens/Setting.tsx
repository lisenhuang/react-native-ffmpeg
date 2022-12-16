import { View, StyleSheet, Alert } from 'react-native'
import { observer } from 'mobx-react-lite'
import { useStore } from '../stores/hooks'
import { activateKeepAwake, deactivateKeepAwake } from 'expo-keep-awake'
import Toast from 'react-native-root-toast'
import { Appbar, Switch, Dialog, Button, Text, TextInput } from 'react-native-paper'
import { useState } from 'react'


const Setting = observer(() => {
  const settingStore = useStore('settingStore')
  const themeStore = useStore('themeStore')

  const [scriptText, setScriptText] = useState('')
  const [showDialog, setShowDialog] = useState(false)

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
    <View className='flex-1'>
      <Appbar.Header>
        <Appbar.Content title='Setting' />
      </Appbar.Header>

      {/* <ItemSwitch title='Mute' value={settingStore.mute} setValue={(e)=>{
        settingStore.setMute(e)
        Alert.alert('Switch Mute', `If you'v opened a webpage, it is required to close and reopen webpage to make mute/unmute effective`, [
          {text: "Got it",}
        ], {userInterfaceStyle: themeStore.dark?'dark':'light'})
      }} 
        describe='Mute video on web and video player'
      /> */}

      <ItemSwitch title='Desktop Mode' value={settingStore.pcMode} setValue={(e)=>{
        settingStore.setPcMode(e)
        Alert.alert('Switch Mode', `If you'v opened a webpage, it is required to close and reopen webpage to make this mode effective`, [
          {text: "Got it"}
        ], {userInterfaceStyle: themeStore.dark?'dark':'light'})
      }} 
        describe='To open webpage in PC layout'
      />

      <ItemSwitch title='Prevent user-unfriendly ADs' value={settingStore.removeOnClick} setValue={(e)=>settingStore.setRemoveOnClick(e)} 
        describe='Normal ADs on web maintains'
      />

      <ItemSwitch title='Keep Awake' value={settingStore.keepAwake} setValue={(e)=>handleKeepAwake(e)}
        describe='Keep the screen always on'
      />

      {/* <ItemSwitch title='Inject JavaScript' value={settingStore.ifInject} setValue={(e)=>{
        if (settingStore.ifInject) {
          settingStore.setIfInject(false)
          return
        }
        setShowDialog(true)
      }}
        describe='Inject JavaScript to webpage'
      /> */}

      <ItemSwitch title='Dark Mode' value={themeStore.dark} setValue={(e)=>{themeStore.setDark(e)}}
        describe='Default follow the system'
      />

      <Dialog visible={showDialog}>
        <Dialog.Title>JavaScript Code</Dialog.Title>
        <Dialog.Content>
        <TextInput
          value={scriptText}
          onChangeText={text => setScriptText(text)}
          multiline
          mode='outlined'
          placeholder="input js code WITHOUT <script> tag, for example: alert('hello')"
          dense
          scrollEnabled
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          style={{maxHeight: 512, minHeight: 128}}
        />
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={()=>setShowDialog(false)}>Cancel</Button>
          <Button onPress={()=>{
            setShowDialog(false)
            if (scriptText) {
              settingStore.setIfInject(true)
              settingStore.setInjectScriptText(scriptText)
            }
          }}>Submit</Button>
        </Dialog.Actions>
      </Dialog>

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

const ItemSwitch = observer((props: {
  value: boolean,
  setValue: (e:boolean)=>void,
  title: string,
  describe: string
}) => {
  const themeStore = useStore('themeStore')
  return (
    <View style={{...styles.listItem, borderColor: themeStore.theme.colors.onSurfaceVariant}}>
      <View>
        <Text style={{fontSize: 17, fontWeight: 'bold'}}>{props.title}</Text>
        <Text style={{color: themeStore.theme.colors.onSurfaceVariant}}>{props.describe}</Text>
      </View>
      <Switch 
        onValueChange={(e)=>props.setValue(e)}
        value={props.value}
      />
    </View>
  )
})