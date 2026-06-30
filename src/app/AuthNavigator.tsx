import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { LoginScreen } from '@/screens/LoginScreen';
import type { LoginResult } from '@/types';
import { AuthStackParamList } from './navigation';

const Stack = createNativeStackNavigator<AuthStackParamList>();

interface AuthNavigatorProps {
  onLoginSuccess: (result: LoginResult) => void;
}

export function AuthNavigator({ onLoginSuccess }: AuthNavigatorProps) {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="Login"
        options={{ title: '登录' }}
      >
        {() => <LoginScreen onLoginSuccess={onLoginSuccess} />}
      </Stack.Screen>
    </Stack.Navigator>
  );
}
