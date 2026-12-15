// Verify Phone UI: props in, callbacks out
import { useMemo } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, InlineAlert, OtpInput } from '@/components';
import { makeStyles } from '@/features/auth/VerifyPhone/VerifyPhone.styles';
import { spacing, useTheme } from '@/theme';
import { MAX_FONT_SCALE } from '@/utils/constant';

interface VerifyPhoneViewProps {
  masked: string;
  code: string;
  error?: string;
  busy: boolean;
  canVerify: boolean;
  canResend: boolean;
  resendLabel: string;
  // The 10 minute sign-in window ran out: only way forward is back to Sign In
  timedOut: boolean;
  showTestNote: boolean;
  onChangeCode: (value: string) => void;
  onVerify: () => void;
  onResend: () => void;
  onBackToSignIn: () => void;
}

export function VerifyPhoneView({
  masked,
  code,
  error,
  busy,
  canVerify,
  canResend,
  resendLabel,
  timedOut,
  showTestNote,
  onChangeCode,
  onVerify,
  onResend,
  onBackToSignIn,
}: VerifyPhoneViewProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + spacing[4] },
        ]}>
        <View style={styles.titles}>
          <Text
            style={styles.title}
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT_SCALE}>
            Enter the code
          </Text>
          <Text style={styles.subtitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {`We sent a 6-digit code to ${masked}. It expires in 5 minutes.`}
          </Text>
        </View>

        <OtpInput value={code} onChange={onChangeCode} error={error} autoFocus />

        <View style={styles.actions}>
          <Button block loading={busy} disabled={!canVerify} onPress={onVerify}>
            Verify
          </Button>
          {timedOut ? (
            <Button block variant="ghost" onPress={onBackToSignIn}>
              Back to Sign In
            </Button>
          ) : (
            <Button
              block
              variant="ghost"
              disabled={!canResend}
              onPress={onResend}>
              {resendLabel}
            </Button>
          )}
        </View>

        <View style={styles.spacer} />

        {showTestNote ? (
          <InlineAlert tone="info">
            Test phone numbers use a fixed code, so no SMS is sent. Codes are in the README.
          </InlineAlert>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
