import { Button, View } from "react-native"
import getM3u8UrlInfos from "../utils/get-m3u8-url-Infos"

const Dev = () => {
  function btnClick() {
    getM3u8UrlInfos('https://m3u8.asxe.eu.org/I-love-my-dad/540p.m3u8')
    .then(res=>{
      console.log(res)
    })
  }
  return (
<View
  style={{flex: 1, alignContent: 'center'}}
>
  <Button
    title='Click me!'
    onPress={btnClick}
  />
</View>
  )
}
export default Dev