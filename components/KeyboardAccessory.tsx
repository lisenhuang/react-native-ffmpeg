import { InputAccessoryView, Keyboard, View } from 'react-native'
import { Button } from 'react-native-paper'
import { observer } from 'mobx-react-lite'
import { useStore } from '../stores/hooks'

export const KEYBOARD_ACCESSORY_ID = 'inputAccessoryViewID'

const KeyboardAccessory = observer(() => {
  const themeStore = useStore('themeStore')

  return (
    <InputAccessoryView nativeID={KEYBOARD_ACCESSORY_ID}>
      <View style={{ backgroundColor: themeStore.theme.colors.keyboardToobarBg }}>
        <Button
          onPress={() => Keyboard.dismiss()}
          uppercase={false}
          style={{ alignSelf: 'flex-end' }}
        >
          Done
        </Button>
      </View>
    </InputAccessoryView>
  )
})

export default KeyboardAccessory
