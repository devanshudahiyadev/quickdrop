// Order progress: Paid and confirmed -> Driver assigned -> Picked up -> Delivered
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Icon } from '@/components/Icon/Icon';
import { makeStyles } from '@/components/StatusTimeline/StatusTimeline.styles';
import { useTheme } from '@/theme';
import type { DisplayStatus } from '@/types/models';
import {
  MAX_FONT_SCALE,
  STATUS_ORDER,
  TIMELINE_STATE_WORD,
  TIMELINE_STEPS,
} from '@/utils/constant';

type StepKey = (typeof TIMELINE_STEPS)[number]['key'];

interface StatusTimelineProps {
  status: DisplayStatus;
  times?: Partial<Record<StepKey, string>>;
  cancelNote?: string;
}

export function StatusTimeline({
  status,
  times = {},
  cancelNote = 'Refund issued to your card',
}: StatusTimelineProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  if (status === 'cancelled') {
    return (
      <View
        style={styles.step}
        accessible
        accessibilityLabel={`Cancelled, ${cancelNote}`}>
        <View style={styles.rail}>
          <View style={[styles.dot, styles.dotCancelled]}>
            <Icon name="x" color={colors.surface} size={12} strokeWidth={3} />
          </View>
        </View>
        <View style={[styles.text, styles.textLast]}>
          <Text style={styles.label}>Cancelled</Text>
          <Text style={styles.time}>{cancelNote}</Text>
        </View>
      </View>
    );
  }

  const at = STATUS_ORDER.indexOf(status);
  return (
    <View>
      {TIMELINE_STEPS.map((step, i) => {
        const index = STATUS_ORDER.indexOf(step.key);
        const state =
          index < at
            ? 'done'
            : index === at
            ? step.key === 'delivered'
              ? 'done'
              : 'current'
            : 'todo';
        const last = i === TIMELINE_STEPS.length - 1;
        const time = times[step.key];
        return (
          <View
            key={step.key}
            style={styles.step}
            accessible
            accessibilityLabel={`${step.label}, ${TIMELINE_STATE_WORD[state]}${time ? `, ${time}` : ''}`}>
            <View style={styles.rail}>
              <View
                style={[
                  styles.dot,
                  state === 'done' && styles.dotDone,
                  state === 'current' && styles.dotCurrent,
                ]}>
                {state === 'done' ? (
                  <Icon name="check" color={colors.surface} size={12} strokeWidth={3} />
                ) : null}
              </View>
              {last ? null : (
                <View
                  style={[styles.connector, state === 'done' && styles.connectorDone]}
                />
              )}
            </View>
            <View style={[styles.text, last && styles.textLast]}>
              <Text
                style={[styles.label, state === 'todo' && styles.labelTodo]}
                maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {step.label}
              </Text>
              {time ? (
                <Text style={styles.time} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  {time}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
