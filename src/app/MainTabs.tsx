import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { EntryScreen } from '@/screens/EntryScreen';
import { HomeScreen } from '@/screens/HomeScreen';
import { LogsScreen } from '@/screens/LogsScreen';
import { SettingsScreen } from '@/screens/SettingsScreen';
import { TrendScreen } from '@/screens/TrendScreen';
import { MainTabParamList } from './navigation';

const Tab = createBottomTabNavigator<MainTabParamList>();

interface MainTabsProps {
  onSignOut: () => void;
}

export function MainTabs({ onSignOut }: MainTabsProps) {
  return (
    <Tab.Navigator screenOptions={{ headerTitleAlign: 'center' }}>
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: '首页' }} />
      <Tab.Screen name="Entry" component={EntryScreen} options={{ title: '记一笔' }} />
      <Tab.Screen name="Logs" component={LogsScreen} options={{ title: '日志' }} />
      <Tab.Screen name="Trend" component={TrendScreen} options={{ title: '趋势' }} />
      <Tab.Screen name="Settings" options={{ title: '设置' }}>
        {() => <SettingsScreen onSignOut={onSignOut} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}
