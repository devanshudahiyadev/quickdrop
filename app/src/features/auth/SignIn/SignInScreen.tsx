// Sign In container: wires the hook to navigation
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSignIn } from '@/features/auth/SignIn/hooks/useSignIn';
import { SignInView } from '@/features/auth/SignIn/SignInView';
import type { AuthStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignIn'>;

export function SignInScreen({ navigation }: Props) {
  const signIn = useSignIn({
    onCodeSent: ({ phone, masked }) =>
      navigation.navigate('VerifyPhone', { phone, masked }),
  });

  return (
    <SignInView
      email={signIn.email}
      password={signIn.password}
      passwordError={signIn.passwordError}
      formError={signIn.formError}
      busy={signIn.busy}
      showTestAccounts={__DEV__}
      onChangeEmail={signIn.setEmail}
      onChangePassword={signIn.setPassword}
      onSubmit={signIn.submit}
    />
  );
}
