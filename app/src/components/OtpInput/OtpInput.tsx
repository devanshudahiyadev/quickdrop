// Six cells for the SMS code; one hidden TextInput takes the digits
import { useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/Icon/Icon';
import { makeStyles } from '@/components/OtpInput/OtpInput.styles';
import { useTheme } from '@/theme';
import { OTP_LENGTH } from '@/utils/constant';

interface OtpInputProps {
  value: string;
  onChange?: (value: string) => void;
  length?: number;
  error?: string;
  label?: string;
}

export function OtpInput({
  value,
  onChange,
  length = OTP_LENGTH,
  error,
  label = 'Verification code',
}: OtpInputProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [focused, setFocused] = useState(false);
  const activeIndex = Math.min(value.length, length - 1);

  return (
    <View style={styles.wrap}>
      <View style={styles.cells}>
        {Array.from({ length }, (_, i) => (
          <View
            key={i}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              styles.cell,
              !error && focused && i === activeIndex && styles.active,
              !!error && styles.errored,
            ]}>
            <Text style={styles.digit}>{value.charAt(i)}</Text>
          </View>
        ))}
        <TextInput
          value={value}
          onChangeText={text =>
            onChange?.(text.replace(/\D/g, '').slice(0, length))
          }
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={length}
          style={styles.nativeInput}
          accessibilityLabel={label}
          accessibilityHint={error}
          caretHidden
        />
      </View>
      {error ? (
        <View style={styles.errorRow}>
          <Icon name="alert" color={colors.dangerInk} size={14} />
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
