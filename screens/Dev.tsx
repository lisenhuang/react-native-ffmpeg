import { Button, View } from "react-native"

const Dev = () => {
  function btnClick() {
    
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