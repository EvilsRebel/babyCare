import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { EntryScreen } from '@/screens/EntryScreen';
import { HomeScreen } from '@/screens/HomeScreen';
import { LogsScreen } from '@/screens/LogsScreen';
import { SettingsScreen } from '@/screens/SettingsScreen';
import { TrendScreen } from '@/screens/TrendScreen';
import { MainTabParamList } from './navigation';

const Tab = createBottomTabNavigator<MainTabParamList>();

export function MainTabs() {
  return (
    <Tab.Navigator screenOptions={{ headerTitleAlign: 'center' }}>
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: '首页' }} />
      <Tab.Screen name="Entry" component={EntryScreen} options={{ title: '记一笔' }} />
      <Tab.Screen name="Logs" component={LogsScreen} options={{ title: '日志' }} />
      <Tab.Screen name="Trend" component={TrendScreen} options={{ title: '趋势' }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: '设置' }} />
    </Tab.Navigator>
  );
}
