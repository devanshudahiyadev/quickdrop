// Single-line input with a label above and a hint or error below
import { useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/Icon/Icon';
import { makeStyles } from '@/components/TextField/TextField.styles';
import { useTheme } from '@/theme';
import type { IconName, TextFieldKind } from '@/types/models';
import { MAX_FONT_SCALE, TEXT_FIELD_INPUT_PROPS } from '@/utils/constant';

interface TextFieldProps {
  label: string;
  value: string;
  onChangeText?: (value: string) => void;
  type?: TextFieldKind;
  placeholder?: string;
  icon?: IconName;
  hint?: string;
  error?: string;
}

export function TextField({
  label,
  value,
  onChangeText,
  type = 'text',
  placeholder,
  icon,
  hint,
  error,
}: TextFieldProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.label} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {label}
      </Text>
      <View
        style={[
          styles.inputWrap,
          focused && styles.focused,
          !!error && styles.errored,
        ]}>
        {icon ? <Icon name={icon} color={colors.inkSubtle} /> : null}
        <TextInput
          {...TEXT_FIELD_INPUT_PROPS[type]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.inkSubtle}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
          accessibilityLabel={label}
          accessibilityHint={error}
        />
      </View>
      {error ? (
        <View style={styles.errorRow}>
          <Icon name="alert" color={colors.dangerInk} size={14} />
          <Text style={styles.error} accessibilityRole="alert">
            {error}
          </Text>
        </View>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}
