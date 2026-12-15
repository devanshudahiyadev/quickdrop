// Shop UI: props in, callbacks out
import { Fragment, useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CartBar, ProductRow, StateView } from '@/components';
import { CART_BAR_SPACE, makeStyles } from '@/features/shop/Shop/Shop.styles';
import type { ShopRow, ShopStatus } from '@/features/shop/Shop/hooks/useShop';
import { spacing, useTheme } from '@/theme';
import type { Cents } from '@/types/models';
import { MAX_FONT_SCALE } from '@/utils/constant';
import { itemsLabel } from '@/utils/helper';

interface ShopViewProps {
  status: ShopStatus;
  rows: ShopRow[];
  itemCount: number;
  subtotalCents: Cents;
  subtitle?: string;
  onChangeQty: (productId: string, qty: number) => void;
  onRetry: () => void;
  onCheckout: () => void;
}

export function ShopView({
  status,
  rows,
  itemCount,
  subtotalCents,
  subtitle,
  onChangeQty,
  onRetry,
  onCheckout,
}: ShopViewProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const showCart = itemCount > 0;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + spacing[2],
            paddingBottom: spacing[6] + (showCart ? CART_BAR_SPACE : 0),
          },
        ]}>
        <View style={styles.header}>
          <Text
            style={styles.title}
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT_SCALE}>
            Shop
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {status === 'loading' ? (
          <View style={styles.card}>
            <StateView kind="loading" rows={4} />
          </View>
        ) : status === 'error' ? (
          <View style={styles.card}>
            <StateView
              kind="error"
              title="We couldn't load the products"
              message="Check your connection and try again."
              actionLabel="Try Again"
              onAction={onRetry}
            />
          </View>
        ) : status === 'empty' ? (
          <View style={styles.card}>
            <StateView
              kind="empty"
              icon="bag"
              title="No products yet"
              message="Products will appear here when they are available."
            />
          </View>
        ) : (
          <>
            <Text style={styles.meta} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {itemsLabel(rows.length)}
            </Text>
            <View style={styles.card}>
              {rows.map((row, index) => (
                <Fragment key={row.product.id}>
                  {index > 0 ? <View style={styles.divider} /> : null}
                  <ProductRow
                    product={row.product}
                    qty={row.qty}
                    onChange={qty => onChangeQty(row.product.id, qty)}
                  />
                </Fragment>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {showCart ? (
        <View style={styles.cartBar}>
          <CartBar
            count={itemCount}
            totalCents={subtotalCents}
            note="+ delivery"
            onPress={onCheckout}
          />
        </View>
      ) : null}
    </View>
  );
}
