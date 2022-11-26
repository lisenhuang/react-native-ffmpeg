import { action, makeObservable, observable } from "mobx";

export default class CounterStore {
  constructor() {
    makeObservable(this)
  }
  @observable
  value: number = 0;

  @action
  increment() {
    this.value += 1;
  }

  @action
  decrement() {
    this.value -= 1;
  }
}