// Account UI: who is signed in, and Sign Out
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Button } from '@/components';
import { makeStyles } from '@/features/account/Account/Account.styles';
import { useTheme } from '@/theme';
import { MAX_FONT_SCALE } from '@/utils/constant';

interface AccountViewProps {
  name: string;
  email: string;
  roleLabel: string;
  busy: boolean;
  onSignOut: () => void;
}

export function AccountView({ name, email, roleLabel, busy, onSignOut }: AccountViewProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View style={styles.screen}>
      <View style={styles.card} accessible accessibilityLabel={`${name}, ${roleLabel}, ${email}`}>
        <Text style={styles.name} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {name}
        </Text>
        <Text style={styles.meta} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {roleLabel}
        </Text>
        <Text style={styles.meta} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {email}
        </Text>
      </View>
      <Button block variant="secondary" loading={busy} onPress={onSignOut}>
        Sign Out
      </Button>
    </View>
  );
}
