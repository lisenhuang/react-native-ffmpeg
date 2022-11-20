
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { NavigationContainer } from '@react-navigation/native'
import Webpage from './screens/Webpage'
import Download from './screens/Download'

const Tab = createBottomTabNavigator()

export default function App() {
  return (
    <NavigationContainer>
      <Tab.Navigator>
        <Tab.Screen name="Webpage" component={Webpage} />
        <Tab.Screen name="Downloads" component={Download} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}