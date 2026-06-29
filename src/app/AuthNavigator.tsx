import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { LoginScreen } from '@/screens/LoginScreen';
import { AuthStackParamList } from './navigation';

const Stack = createNativeStackNavigator<AuthStackParamList>();

interface AuthNavigatorProps {
  onEnterApp: () => void;
}

export function AuthNavigator({ onEnterApp }: AuthNavigatorProps) {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="Login"
        options={{ title: '登录' }}
      >
        {() => <LoginScreen onEnterApp={onEnterApp} />}
      </Stack.Screen>
    </Stack.Navigator>
  );
}
