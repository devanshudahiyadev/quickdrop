// Text button for the one main action in a view
import { useMemo } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import { Icon } from '@/components/Icon/Icon';
import { makeStyles } from '@/components/Button/Button.styles';
import { useTheme } from '@/theme';
import type { IconName } from '@/types/models';
import { MAX_FONT_SCALE } from '@/utils/constant';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps {
  children: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  block?: boolean;
  // Spinner and disabled while a request is in flight (blocks double taps)
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  accessibilityLabel?: string;
}

export function Button({
  children,
  onPress,
  variant = 'primary',
  size = 'md',
  block,
  loading,
  disabled,
  icon,
  accessibilityLabel,
}: ButtonProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const inactive = !!disabled || !!loading;

  const textColor = inactive
    ? styles.textDisabled
    : variant === 'primary'
    ? styles.textPrimary
    : variant === 'secondary'
    ? styles.textSecondary
    : variant === 'ghost'
    ? styles.textGhost
    : styles.textDanger;
  const iconColor = inactive
    ? colors.inkSubtle
    : variant === 'primary'
    ? colors.onPrimary
    : variant === 'secondary'
    ? colors.ink
    : variant === 'ghost'
    ? colors.primary
    : colors.danger;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: inactive, busy: !!loading }}
      style={({ pressed }) => [
        styles.base,
        size === 'sm' && styles.small,
        block && styles.block,
        styles[variant],
        pressed && !inactive && styles[`${variant}Pressed`],
        inactive && styles.disabled,
      ]}>
      {loading ? (
        <ActivityIndicator color={iconColor} />
      ) : icon ? (
        <Icon name={icon} color={iconColor} size={18} />
      ) : null}
      <Text
        style={[size === 'sm' ? styles.textSmall : styles.text, textColor]}
        maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {children}
      </Text>
    </Pressable>
  );
}
