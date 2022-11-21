/**
 * show Downloading from mobx data
 * show Downloaded from database
 */
import { Button, Text, View, FlatList } from 'react-native'
import { observer } from 'mobx-react-lite'
import { useStore } from '../stores/hooks'
import { useState } from 'react'
import { Downloading } from '../stores/DownloadingStore'

let mockDownloadings: Downloading[] = []

for (let i=1; i<16; i++) {
  mockDownloadings.push({
    ffmpegSessionId: 0,
    title: `Title ${i}`,
    sizeBytes: 1234567,
    duration: 123,
    progress: 0.66,
    videoUrl: 'string',
  })
}


const Download = observer(() =>{
  const downloadingStorage = useStore('downloadingStore')
  const [selected, setSelected] = useState<'downloading'|'downloaded'>('downloading')
  return (
    <View>
      <View style={{display: 'flex', alignItems: 'center', flexDirection: 'row', justifyContent: 'space-around'}}>
        <Button
          title='Downloading'
          color={selected==='downloading'?'':'#aaaaaa'}
          onPress={()=>setSelected('downloading')}
        />
        <Button
          title='Downloaded'
          color={selected==='downloaded'?'':'#aaaaaa'}
          onPress={()=>setSelected('downloaded')}
        />
      </View>

      {selected==='downloading'&&
        <FlatList 
          data={downloadingStorage.downloadings} 
          renderItem={({item}) => <DownloadingItem dling={item} />}
          style={{marginBottom: 32}}
        />
      }
    </View>
  )
})
export default Download

function DownloadingItem(props: {
  dling: Downloading
}) {
  return (
<View style={{backgroundColor: '#ffffff', marginBottom: 10, padding: 10}}>
  <Text style={{fontWeight: 'bold'}}>{props.dling.title}</Text>
  <View style={{display: 'flex', flexDirection: 'row', alignItems: 'center'}}>
    <Text>{props.dling.progress}</Text>
    <Text style={{marginHorizontal: 10}}>{props.dling.sizeBytes}</Text>
    <Text>{props.dling.duration}</Text>
  </View>
</View>
  )
}