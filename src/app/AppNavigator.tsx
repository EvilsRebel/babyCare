import { NavigationContainer, DefaultTheme } from '@react-navigation/native';

import { AuthNavigator } from './AuthNavigator';
import { MainTabs } from './MainTabs';
import { StartupGate } from './StartupGate';

const appTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: '#ffffff',
    primary: '#1f6feb',
  },
};

function shouldShowAuthStack(): boolean {
  return true;
}

export function AppNavigator() {
  const showAuthStack = shouldShowAuthStack();

  return (
    <StartupGate>
      <NavigationContainer theme={appTheme}>
        {showAuthStack ? <AuthNavigator /> : <MainTabs />}
      </NavigationContainer>
    </StartupGate>
  );
}
