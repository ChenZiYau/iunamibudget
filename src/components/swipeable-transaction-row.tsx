import { StyleSheet, Text, View } from 'react-native';
import { RectButton } from 'react-native-gesture-handler';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import { TransactionRow } from '@/components/transaction-row';
import { Colors } from '@/constants/theme';
import type { TransactionRow as Row } from '@/hooks/use-transactions';

type Props = {
  row: Row;
  currency: string;
  onPress: () => void;
  onDelete: () => void;
};

export function SwipeableTransactionRow({ row, currency, onPress, onDelete }: Props) {
  return (
    <ReanimatedSwipeable
      friction={2}
      rightThreshold={40}
      renderRightActions={() => (
        <RectButton style={styles.deleteAction} onPress={onDelete}>
          <Text style={styles.deleteText}>Delete</Text>
        </RectButton>
      )}>
      <View style={styles.rowBg}>
        <TransactionRow row={row} currency={currency} onPress={onPress} />
      </View>
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  rowBg: { backgroundColor: Colors.dark.background },
  deleteAction: {
    backgroundColor: Colors.dark.expense,
    justifyContent: 'center',
    alignItems: 'center',
    width: 88,
    marginVertical: 4,
    borderRadius: 12,
  },
  deleteText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
