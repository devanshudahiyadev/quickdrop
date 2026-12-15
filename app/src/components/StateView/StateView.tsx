// Loading skeleton, error with retry, and empty state for every list
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Text, View } from 'react-native';
import { Button } from '@/components/Button/Button';
import { Icon } from '@/components/Icon/Icon';
import { makeStyles } from '@/components/StateView/StateView.styles';
import { useTheme } from '@/theme';
import type { IconName } from '@/types/models';
import { MAX_FONT_SCALE, SKELETON_LINE_WIDTHS } from '@/utils/constant';

interface StateViewProps {
  kind: 'loading' | 'error' | 'empty';
  title?: string;
  message?: string;
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
  rows?: number;
}

function Skeleton({ rows }: { rows: number }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const opacity = useRef(new Animated.Value(1)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.4, duration: 800, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 800, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, opacity]);

  return (
    <Animated.View
      style={[styles.list, { opacity }]}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.skelRow}>
          <View style={[styles.skel, styles.thumb]} />
          <View style={styles.lines}>
            <View
              style={[
                styles.skel,
                styles.line,
                { width: SKELETON_LINE_WIDTHS[i % SKELETON_LINE_WIDTHS.length] },
              ]}
            />
            <View style={[styles.skel, styles.line, styles.lineShort]} />
          </View>
        </View>
      ))}
    </Animated.View>
  );
}

export function StateView({
  kind,
  title,
  message,
  icon,
  actionLabel,
  onAction,
  rows = 4,
}: StateViewProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  if (kind === 'loading') {
    return <Skeleton rows={rows} />;
  }
  const isError = kind === 'error';

  return (
    <View style={styles.state} accessibilityRole={isError ? 'alert' : undefined}>
      <View style={[styles.iconCircle, isError && styles.iconCircleError]}>
        <Icon
          name={icon ?? (isError ? 'alert' : 'box')}
          color={isError ? colors.dangerInk : colors.inkMuted}
          size={26}
        />
      </View>
      <Text style={styles.title} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {title ?? (isError ? 'Something went wrong' : 'Nothing here yet')}
      </Text>
      {message ? (
        <Text style={styles.message} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {message}
        </Text>
      ) : null}
      {actionLabel ? (
        <Button
          size="sm"
          variant={isError ? 'primary' : 'secondary'}
          icon={isError ? 'refresh' : undefined}
          onPress={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </View>
  );
}
