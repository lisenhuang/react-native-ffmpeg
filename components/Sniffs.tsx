import { FlatList, Text, View, Button } from 'react-native'
export type ListData = {
  size: number, 
  duration: number,
  videoUrl: string
}

const Sniffs = (props: {
  listData: ListData[],
  download: Function
}) => {
  return (
    <View>
      <FlatList
        data={props.listData}
        renderItem={({item, index}) => <View style={{
          marginBottom: 8, paddingHorizontal: 8,
          backgroundColor: '#eeeeee',
          paddingVertical: 8,
          display: 'flex', flexDirection: 'row'
        }}>
          <View>
            <Button
              title='Download'
              onPress={()=>props.download(index)}
            />
          </View>
          <View>
            <Text 
              style={{fontSize: 16, fontWeight: 'bold', width:'100%'}}
              numberOfLines={1}
              ellipsizeMode='tail'
            >Video-{index+1}</Text>
            <View style={{
              display: 'flex', flexDirection: 'row'
            }}>
              <Text style={{marginRight: 8}}>{fileSizeFormat(item.size)}</Text>
              <Text>{durationFormat(item.duration)}</Text>
            </View>
          </View>
        </View>}
      />
    </View>
  );
}

export default Sniffs

function fileSizeFormat(bytes: number): string {
  const gigabytes = bytes/1024/1024/1024
  const megabytes = bytes/1024/1024
  if (gigabytes>1) {
    return `${gigabytes.toFixed(2)}GB`
  } else {
    return `${megabytes.toFixed(2)}MB`
  }
}

function durationFormat(duration: number): string {
  if (duration<1) return ''
  const hour = Math.floor(duration/3600)
  const minute = Math.floor( (duration-hour*3600)/60 )
  const second = Math.ceil(duration%60)
  return `${hour}:${minute}:${second}`
}