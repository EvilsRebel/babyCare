import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ApiClientProvider, defaultApiClient } from '@/api';
import { AppNavigator } from '@/app/AppNavigator';

export default function App() {
  return (
    <ApiClientProvider apiClient={defaultApiClient}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <AppNavigator />
      </SafeAreaProvider>
    </ApiClientProvider>
  );
}
