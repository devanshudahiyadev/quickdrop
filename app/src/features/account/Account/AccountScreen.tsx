// Account container
import { useAccount } from '@/features/account/Account/hooks/useAccount';
import { AccountView } from '@/features/account/Account/AccountView';

export function AccountScreen() {
  const account = useAccount();

  return (
    <AccountView
      name={account.name}
      email={account.email}
      roleLabel={account.roleLabel}
      busy={account.busy}
      onSignOut={account.onSignOut}
    />
  );
}
