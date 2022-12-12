import { FlatList, View } from 'react-native'
import durationFormat from '../utils/durationFormat'
import fileSizeFormat from '../utils/fileSizeFormat'
import { Button, Text } from 'react-native-paper'
import { observer } from 'mobx-react-lite'
import { useStore } from '../stores/hooks'

export type ListData = {
  size: number, 
  duration: number,
  videoUrl: string,
  isM3u8?: boolean, // used to calc process of mp4 or m3u8
  webUrl: string,
  webTitle: string
}

const Sniffs = observer((props: {
  listData: ListData[],
  download: Function
}) => {
  const themeStore = useStore('themeStore')
  return (
    <View style={{backgroundColor: themeStore.theme.colors.background}}>
      {props.listData.length>0&&<FlatList
        data={props.listData}
        renderItem={({item, index}) => <View style={{
          marginBottom: 8, paddingHorizontal: 8,
          backgroundColor: themeStore.theme.colors.secondaryBackground,
          paddingVertical: 8,
          display: 'flex', flexDirection: 'row'
        }}>
          <View>
            <Button
              onPress={()=>props.download(index)}
            >Download</Button>
          </View>
          <View style={{width: 0, flexGrow: 1}}>
            <Text 
              style={{fontSize: 16, fontWeight: 'bold', width:'100%'}}
              numberOfLines={1}
            >Video-{index+1}</Text>
            <View style={{
              display: 'flex', flexDirection: 'row'
            }}>
              {item.size>0&&<Text style={{marginRight: 8}}>{fileSizeFormat(item.size)}</Text>}
              {item.duration>0&&<Text>{durationFormat(item.duration)}</Text>}
            </View>
          </View>
        </View>}
      />}
      {0===props.listData.length&&<View style={{padding: 10}}>
        <Text>No videos found</Text>
      </View>}
    </View>
  );
})

export default Sniffs