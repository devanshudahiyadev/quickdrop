// Banner for messages that belong to the screen (not a toast)
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { Button } from '@/components/Button/Button';
import { Icon } from '@/components/Icon/Icon';
import { makeStyles } from '@/components/InlineAlert/InlineAlert.styles';
import { useTheme } from '@/theme';
import type { AlertTone, IconName } from '@/types/models';
import { ALERT_ICON, ALERT_TONE, MAX_FONT_SCALE } from '@/utils/constant';
import { toneColors } from '@/utils/helper';

interface InlineAlertProps {
  tone?: AlertTone;
  title?: string;
  messages?: string[];
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
  // Extra buttons under the message (e.g. BatteryBanner's Not Now / Start Anyway)
  actions?: ReactNode;
  // Announce immediately; defaults to true for danger
  urgent?: boolean;
  children?: string;
}

export function InlineAlert({
  tone = 'danger',
  title,
  messages,
  icon,
  actionLabel,
  onAction,
  actions,
  urgent = tone === 'danger',
  children,
}: InlineAlertProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(), []);
  const palette = toneColors(colors, ALERT_TONE[tone]);

  return (
    <View
      style={[styles.alert, { backgroundColor: palette.background }]}
      accessibilityRole={urgent ? 'alert' : undefined}
      accessibilityLiveRegion={urgent ? 'assertive' : 'polite'}>
      <Icon name={icon ?? ALERT_ICON[tone]} color={palette.text} />
      <View style={styles.body}>
        {title ? (
          <Text
            style={[styles.title, { color: palette.text }]}
            maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {title}
          </Text>
        ) : null}
        {messages?.map(message => (
          <View key={message} style={styles.listItem}>
            <Text style={[styles.text, { color: palette.text }]}>{'•'}</Text>
            <Text
              style={[styles.text, styles.listText, { color: palette.text }]}
              maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {message}
            </Text>
          </View>
        ))}
        {children ? (
          <Text
            style={[styles.text, { color: palette.text }]}
            maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {children}
          </Text>
        ) : null}
        {actionLabel || actions ? (
          <View style={styles.actions}>
            {actionLabel ? (
              <Button size="sm" variant="secondary" onPress={onAction}>
                {actionLabel}
              </Button>
            ) : null}
            {actions}
          </View>
        ) : null}
      </View>
    </View>
  );
}
