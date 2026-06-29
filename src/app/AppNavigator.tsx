import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { useState } from 'react';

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

type SessionState = 'auth' | 'main';

interface AppNavigatorProps {
  initialSessionState?: SessionState;
}

export function AppNavigator({ initialSessionState = 'auth' }: AppNavigatorProps) {
  const [sessionState, setSessionState] = useState<SessionState>(initialSessionState);

  return (
    <StartupGate>
      <NavigationContainer theme={appTheme}>
        {sessionState === 'auth' ? (
          <AuthNavigator onEnterApp={() => setSessionState('main')} />
        ) : (
          <MainTabs onSignOut={() => setSessionState('auth')} />
        )}
      </NavigationContainer>
    </StartupGate>
  );
}
