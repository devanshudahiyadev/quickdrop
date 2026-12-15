// Shown when the account cannot be verified (network, missing profile, unknown role)
import { useMemo } from 'react';
import { View } from 'react-native';
import { Button, StateView } from '@/components';
import { makeStyles } from '@/navigation/SessionError/SessionError.styles';
import { useTheme } from '@/theme';

interface SessionErrorViewProps {
  busy: boolean;
  onRetry: () => void;
  onSignOut: () => void;
}

export function SessionErrorView({ busy, onRetry, onSignOut }: SessionErrorViewProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View style={styles.screen}>
      <StateView
        kind="error"
        title="We couldn't load your account"
        message="Check your connection and try again. If it keeps happening, sign out and sign in again."
        actionLabel="Try Again"
        onAction={onRetry}
      />
      <Button block variant="secondary" loading={busy} onPress={onSignOut}>
        Sign Out
      </Button>
    </View>
  );
}
