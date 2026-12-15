// Signed out (or password step done, phone code pending): Sign In -> Verify Phone
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SignInScreen } from '@/features/auth/SignIn/SignInScreen';
import { VerifyPhoneScreen } from '@/features/auth/VerifyPhone/VerifyPhoneScreen';
import { useStackOptions } from '@/navigation/options';
import type { AuthStackParamList } from '@/navigation/types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export function AuthStack() {
  const options = useStackOptions();

  return (
    <Stack.Navigator screenOptions={options}>
      <Stack.Screen name="SignIn" component={SignInScreen} options={{ headerShown: false }} />
      <Stack.Screen
        name="VerifyPhone"
        component={VerifyPhoneScreen}
        options={{ title: '', headerBackTitle: 'Sign In' }}
      />
    </Stack.Navigator>
  );
}
