import { View } from "react-native"
import { Button, Paragraph } from 'react-native-paper'


const Dev = () => {
  function btnClick() {
    
  }

  return (
<View className="flex-1 items-center justify-center bg-white">
  <Button icon="camera" mode="contained" onPress={() => console.log('Pressed')}>
    Press me
  </Button>
  <Paragraph className='text-[#0000ff]'>Paragraph</Paragraph>
</View>
  )
}
export default Dev