import { Button, Text, View } from 'react-native'
const Url = require('url-parse')
/**
 * show Downloading from mobx data
 * show Downloaded from database
 */
const Download = () =>{
  function btnClick() {
    // const url = new Url('https://m3u8.asxe.eu.org/I-love-my-dad/foo/baa/index.html'.trim())
    // console.log(url)
    // console.log( url?.origin )
    // let pathname = url?.pathname
    // const splited = pathname.split('/')
    // if (''!==splited.pop()) {
    //   pathname = ''
    //   for (const key in splited) {
    //     if (Number(key) < splited.length) {
    //       pathname += `/${splited[key]}`
    //     }
    //   }
    // }
    // console.log( `${url?.origin}${pathname}/` )
    const urlConverted = convertAbsoluteUrl(
      'https://m3u8.asxe.eu.org/I-love-my-dad/foo/baa/index.html/', 
      './xxxx.mp4'
    )
    console.log(urlConverted)
  }
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Text>Downloads Page</Text>
      <Button
        title='Click here'
        onPress={btnClick}
      />
    </View>
  )
}
export default Download

function convertAbsoluteUrl(fullUrl: string, relativeUrl: string):string {
  let url = new Url(fullUrl)
  let pathname = url?.pathname
  const splited = pathname.split('/')
  let urlConverted = relativeUrl
  if (''!==splited.pop()) {
    pathname = ''
    for (const key in splited) {
      if (Number(key) < splited.length) {
        pathname += `/${splited[key]}`
      }
    }
  }
  if (0===relativeUrl?.trim()?.indexOf('/')) {
    urlConverted = `${url?.origin}${relativeUrl}`
  } else {
    urlConverted = `${url?.origin}${pathname}/${relativeUrl}`
  }
  return urlConverted
}