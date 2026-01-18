import { action, makeObservable, observable } from "mobx"

export default class HeadersStore {
  constructor() {
    makeObservable(this)
  }
  @observable
  headers = {
    accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9',
    'accept-encoding': 'gzip, deflate, br',
    'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8',
    authorization: undefined,
    'connection': 'Keep-Alive',
    cookie: undefined,
    origin: undefined,
    'sec-fetch-dest': 'video',
    referer: undefined,
    'user-agent': undefined
  }

  @action
  updateHeader(header: Record<string, string>) {
    this.headers = {...this.headers, ...header}
  }
}
