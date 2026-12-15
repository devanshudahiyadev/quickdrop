import { StyleSheet } from 'react-native';
import { radius, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const DOT = spacing[5];
const CONNECTOR_WIDTH = 2;

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    step: { flexDirection: 'row', gap: spacing[3] },
    rail: { alignItems: 'center', width: DOT },
    dot: {
      width: DOT,
      height: DOT,
      borderRadius: radius.full,
      borderWidth: CONNECTOR_WIDTH,
      borderColor: colors.lineStrong,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dotDone: { backgroundColor: colors.success, borderColor: colors.success },
    dotCurrent: { borderColor: colors.warning },
    dotCancelled: { backgroundColor: colors.danger, borderColor: colors.danger },
    connector: {
      width: CONNECTOR_WIDTH,
      flex: 1,
      minHeight: spacing[4],
      backgroundColor: colors.line,
    },
    connectorDone: { backgroundColor: colors.success },
    text: { flex: 1, paddingBottom: spacing[4], gap: spacing[1] / 2 },
    textLast: { paddingBottom: 0 },
    label: { ...type.body, color: colors.ink },
    labelTodo: { color: colors.inkSubtle },
    time: { ...type.footnote, color: colors.inkMuted },
  });
