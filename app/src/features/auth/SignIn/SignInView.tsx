// Sign In UI: props in, callbacks out
import { useMemo } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, InlineAlert, TextField } from '@/components';
import { BrandMark } from '@/features/auth/SignIn/components/BrandMark/BrandMark';
import { makeStyles } from '@/features/auth/SignIn/SignIn.styles';
import { spacing, useTheme } from '@/theme';
import { MAX_FONT_SCALE } from '@/utils/constant';

interface SignInViewProps {
  email: string;
  password: string;
  passwordError?: string;
  formError?: string;
  busy: boolean;
  showTestAccounts: boolean;
  onChangeEmail: (value: string) => void;
  onChangePassword: (value: string) => void;
  onSubmit: () => void;
}

export function SignInView({
  email,
  password,
  passwordError,
  formError,
  busy,
  showTestAccounts,
  onChangeEmail,
  onChangePassword,
  onSubmit,
}: SignInViewProps) {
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
          {
            paddingTop: insets.top + spacing[10],
            paddingBottom: insets.bottom + spacing[4],
          },
        ]}>
        <View style={styles.header}>
          <BrandMark />
          <View style={styles.titles}>
            <Text
              style={styles.title}
              accessibilityRole="header"
              maxFontSizeMultiplier={MAX_FONT_SCALE}>
              Sign in to QuickDrop
            </Text>
            <Text style={styles.subtitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              Customers and drivers use the same app. We’ll take you to the right place.
            </Text>
          </View>
        </View>

        <View style={styles.fields}>
          <TextField
            label="Email"
            type="email"
            icon="mail"
            placeholder="you@example.com"
            value={email}
            onChangeText={onChangeEmail}
          />
          <TextField
            label="Password"
            type="password"
            icon="lock"
            value={password}
            onChangeText={onChangePassword}
            error={passwordError}
          />
        </View>

        <View style={styles.actions}>
          {formError ? <InlineAlert tone="danger">{formError}</InlineAlert> : null}
          <Button block loading={busy} onPress={onSubmit}>
            Continue
          </Button>
          <Text style={styles.hint} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            Next we text a 6-digit code to the phone on your account.
          </Text>
        </View>

        <View style={styles.spacer} />

        {showTestAccounts ? (
          <View style={styles.testAccounts}>
            <Text style={styles.testAccountsText}>
              <Text style={styles.testAccountsStrong}>Test accounts</Text>
              {' · customer1@quickdrop.test, driver1@quickdrop.test (password and codes in the README)'}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
