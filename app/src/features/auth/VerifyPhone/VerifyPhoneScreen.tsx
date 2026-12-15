// Verify Phone container: route params in, hook and view wired together
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useVerifyPhone } from '@/features/auth/VerifyPhone/hooks/useVerifyPhone';
import { VerifyPhoneView } from '@/features/auth/VerifyPhone/VerifyPhoneView';
import type { AuthStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'VerifyPhone'>;

export function VerifyPhoneScreen({ navigation, route }: Props) {
  const { phone, masked } = route.params;
  const verifyPhone = useVerifyPhone({ phone });

  return (
    <VerifyPhoneView
      masked={masked}
      code={verifyPhone.code}
      error={verifyPhone.error}
      busy={verifyPhone.busy}
      canVerify={verifyPhone.canVerify}
      canResend={verifyPhone.canResend}
      resendLabel={verifyPhone.resendLabel}
      timedOut={verifyPhone.timedOut}
      showTestNote={__DEV__}
      onChangeCode={verifyPhone.setCode}
      onVerify={verifyPhone.verify}
      onResend={verifyPhone.resend}
      onBackToSignIn={navigation.goBack}
    />
  );
}
