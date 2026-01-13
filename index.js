let registerRootComponent;
try {
  ({ registerRootComponent } = require("expo"));
} catch (e) {
  // eslint-disable-next-line no-console
  console.error("Failed to require expo", e, e?.stack);
  throw e;
}

let App;
try {
  App = require("./App").default;
} catch (e) {
  // eslint-disable-next-line no-console
  console.error("Failed to require ./App", e, e?.stack);
  throw e;
}

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
