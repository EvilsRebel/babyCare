import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { useState } from 'react';

import { OnboardingScreen } from '@/screens/OnboardingScreen';
import type { LoginResult } from '@/types';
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

type SessionState = 'auth' | 'onboarding' | 'main';

interface AppNavigatorProps {
  initialSessionState?: SessionState;
}

export function AppNavigator({ initialSessionState = 'auth' }: AppNavigatorProps) {
  const [sessionState, setSessionState] = useState<SessionState>(initialSessionState);

  function handleLoginSuccess(result: LoginResult) {
    if (result.needsOnboarding || !result.defaultFamilyId) {
      setSessionState('onboarding');
      return;
    }

    setSessionState('main');
  }

  return (
    <StartupGate>
      <NavigationContainer theme={appTheme}>
        {sessionState === 'auth' ? (
          <AuthNavigator onLoginSuccess={handleLoginSuccess} />
        ) : null}
        {sessionState === 'onboarding' ? <OnboardingScreen /> : null}
        {sessionState === 'main' ? <MainTabs onSignOut={() => setSessionState('auth')} /> : null}
      </NavigationContainer>
    </StartupGate>
  );
}
