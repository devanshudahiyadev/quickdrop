// Explains why QuickDrop wants the driver's location before the system asks for it
import { useMemo } from 'react';
import { Modal, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components';
import { makeStyles } from '@/features/driver/DeliveryDetail/components/LocationExplainer/LocationExplainer.styles';
import { spacing, useTheme } from '@/theme';
import { LOCATION_MESSAGES, MAX_FONT_SCALE } from '@/utils/constant';

interface LocationExplainerProps {
  visible: boolean;
  // true: go on to the system prompt; false: Not Now
  onAnswer: (go: boolean) => void;
}

export function LocationExplainer({ visible, onAnswer }: LocationExplainerProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const hint = Platform.OS === 'ios' ? LOCATION_MESSAGES.explainerIos : LOCATION_MESSAGES.explainerAndroid;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => onAnswer(false)}
      accessibilityViewIsModal>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing[4] }]}>
          <View style={styles.grabber} />
          <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {LOCATION_MESSAGES.explainerTitle}
          </Text>
          <Text style={styles.body} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {LOCATION_MESSAGES.explainerBody}
          </Text>
          <Text style={styles.hint} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {hint}
          </Text>
          <View style={styles.actions}>
            <Button block onPress={() => onAnswer(true)}>
              {LOCATION_MESSAGES.explainerContinue}
            </Button>
            <Button block variant="secondary" onPress={() => onAnswer(false)}>
              {LOCATION_MESSAGES.explainerNotNow}
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}
