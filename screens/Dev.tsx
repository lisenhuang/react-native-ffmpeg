import { Linking, View, Alert } from "react-native"
import { Button } from 'react-native-paper'
import {check, PERMISSIONS, RESULTS} from 'react-native-permissions'
import NetInfo from "@react-native-community/netinfo"

const Dev = () => {
  function btnClick() {
    check(PERMISSIONS.IOS.PHOTO_LIBRARY_ADD_ONLY).then(res=>{
      console.log('PHOTO_LIBRARY_ADD_ONLY', res)
      if (res===RESULTS.BLOCKED) {
        Alert.alert('Permission Required', 
          `You need to grant permission "Add Photos Only" before saving`,
          [
            {text: "Cancel", style: "cancel"},
            {text: "Go to Settings", onPress: ()=>Linking.openSettings()},
          ]
        )
      }
    })
  }

  function networkTestClick() {
    NetInfo.fetch().then(state => {
      console.log("Connection state", state)
      Alert.alert('Network', JSON.stringify(state))
    })
  }

  return (
<View className="flex-1 items-center justify-center bg-white">
  <Button mode="contained" onPress={btnClick}>
    Press me
  </Button>

  <Button mode="contained" onPress={networkTestClick} className='mt-4'>
    Net work test
  </Button>
</View>
  )
}
export default Dev