import { View, StyleSheet, Alert } from 'react-native'
import { observer } from 'mobx-react-lite'
import { useStore } from '../stores/hooks'
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake'
import Toast from 'react-native-root-toast'
import { Appbar, Switch, Dialog, Button, Text, TextInput } from 'react-native-paper'
import { useState } from 'react'
import "../i18n.config"
import { t } from 'i18next'

const Setting = observer(() => {
  const settingStore = useStore('settingStore')
  const themeStore = useStore('themeStore')

  const [scriptText, setScriptText] = useState('')
  const [showDialog, setShowDialog] = useState(false)

  function handleKeepAwake(ifAwake: boolean) {
    settingStore.setKeepAwake(ifAwake)
    if (ifAwake) {
      activateKeepAwakeAsync().then(() => {
        Toast.show(t('KEEP_AWAKE_ON'), {
          duration: Toast.durations.SHORT,
          position: Toast.positions.CENTER
        })
      })
      return
    }
    deactivateKeepAwake().then(() => {
      Toast.show(t('KEEP_AWAKE_OFF'), {
        duration: Toast.durations.SHORT,
        position: Toast.positions.CENTER
      })
    })
  }

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.Content title={t('SETTINGS')!} />
      </Appbar.Header>

      <ItemSwitch title={t('DESKTOP_MODE')} value={settingStore.pcMode} setValue={(e) => {
        settingStore.setPcMode(e)
      }}
        describe={t('DESKTOP_MODE_DESCRIPTION')}
      />

      <ItemSwitch title={t('PREVENT_AD_TITLE')} value={settingStore.removeOnClick} setValue={(e) => settingStore.setRemoveOnClick(e)}
        describe={t('PREVENT_AD_DESCRIPTION')}
      />

      <ItemSwitch title={t('AWAKE_TITLE')} value={settingStore.keepAwake} setValue={(e) => handleKeepAwake(e)}
        describe={t('AWAKE_DESCRIPTION')}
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

      <ItemSwitch title={t('DARK_TITLE')} value={themeStore.dark} setValue={(e) => { themeStore.setDark(e) }}
        describe={t('DARK_DESCRIPTION')}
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
            style={{ maxHeight: 512, minHeight: 128 }}
          />
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={() => setShowDialog(false)}>Cancel</Button>
          <Button onPress={() => {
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
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 10
  }
})

const ItemSwitch = observer((props: {
  value: boolean,
  setValue: (e: boolean) => void,
  title: string,
  describe: string
}) => {
  const themeStore = useStore('themeStore')
  return (
    <View style={{ ...styles.listItem, borderColor: themeStore.theme.colors.onSurfaceVariant }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ fontSize: 17, fontWeight: 'bold' }}>{props.title}</Text>
        <Text style={{ color: themeStore.theme.colors.onSurfaceVariant }}>{props.describe}</Text>
      </View>
      <Switch
        style={{ marginRight: 6 }}
        onValueChange={(e) => props.setValue(e)}
        value={props.value}
      />
    </View>
  )
})