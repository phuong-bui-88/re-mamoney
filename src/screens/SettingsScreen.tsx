import { Ionicons } from '@react-native-vector-icons/ionicons';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Switch } from 'react-native';
import ScreenBackground from '@components/ScreenBackground';
import ScreenHeader from '@components/ScreenHeader';
import { cardStyles } from '@styles/index';
import { useAuthStore } from '@store/index';
import { useTourStore } from '@store/tourStore';
import { C } from '@theme/index';

const styles = StyleSheet.create({
  accountAvatar: {
    alignItems: 'center',
    backgroundColor: C.primaryLight,
    borderRadius: 20,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  accountAvatarCurrent: {
    backgroundColor: C.primary,
  },
  accountAvatarText: {
    color: C.primary,
    fontSize: 16,
    fontWeight: 'bold',
  },
  accountAvatarTextCurrent: {
    color: C.white,
  },
  accountEmail: {
    color: C.textDark,
    flex: 1,
    fontSize: 15,
    marginLeft: 12,
  },
  accountItem: {
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  accountItemCurrent: {
    backgroundColor: C.primaryLight,
    borderRadius: 14,
    marginBottom: 2,
  },
  accountSwitch: {
    alignItems: 'center',
    backgroundColor: C.primary,
    borderRadius: 14,
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  accountSwitchText: {
    color: C.white,
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 4,
  },
  container: {
    backgroundColor: C.bg,
    flex: 1,
  },
  item: {
    borderBottomColor: C.divider,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  itemCentered: {
    alignItems: 'center',
  },
  label: {
    color: C.textDark,
    fontSize: 15,
  },
  lastItem: {
    borderBottomWidth: 0,
  },
  quickAction: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  quickActionLabel: {
    color: C.textDark,
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 16,
  },
  section: {
    padding: 20,
  },
  sectionTitle: {
    color: C.textDark,
    fontSize: 17,
    fontWeight: '800',
  },
  sectionTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    marginBottom: 8,
  },
  signOutButton: {
    alignItems: 'center',
    backgroundColor: C.red,
    borderRadius: 16,
    elevation: 3,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    marginHorizontal: 16,
    marginTop: 16,
    paddingVertical: 16,
    shadowColor: C.red,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
  },
  signOutText: {
    color: C.white,
    fontSize: 16,
    fontWeight: '700',
  },
  tile: {
    alignItems: 'center',
    backgroundColor: C.primaryLight,
    borderRadius: 14,
    height: 44,
    justifyContent: 'center',
    marginRight: 12,
    width: 44,
  },
  value: {
    color: C.textLight,
    flexShrink: 1,
    fontSize: 15,
    marginLeft: 12,
    textAlign: 'right',
  },
});

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function SectionTitle({ icon, title }: { icon: IconName; title: string }): React.ReactElement {
  return (
    <View style={styles.sectionTitleRow}>
      <View style={styles.tile}>
        <Ionicons name={icon} size={22} color={C.primary} />
      </View>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

export default function SettingsScreen(): React.ReactElement {
  const { user, selectedUser, savedAccounts, signOut, switchToAccount } = useAuthStore();
  const navigation = useNavigation();
  const { everyLogin, setEveryLogin, start: startTour } = useTourStore();

  const handleReplayTour = () => {
    if (user) startTour(user.id);
  };

  const handleReplayTransactionsGuide = (): void => {
    if (user) startTour(user.id, 'transactions');
  };

  const handleAddTransaction = () => {
    navigation.navigate('AddTransaction' as never);
  };

  const handleSwitch = (account: (typeof savedAccounts)[0]) => {
    if (account.userId === selectedUser?.id) return;
    switchToAccount(account);
  };

  const isCurrentUser = (account: (typeof savedAccounts)[0]) => account.userId === selectedUser?.id;

  return (
    <View style={styles.container}>
      <ScreenBackground />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        testID="settings-scroll"
      >
        <ScreenHeader icon="settings" title="Settings" testID="settings-header" />
        <View style={[cardStyles.card, styles.section]}>
          <SectionTitle icon="person" title="Account" />
          <View style={styles.item}>
            <Text style={styles.label}>Email</Text>
            <Text style={styles.value} numberOfLines={1}>
              {user?.email}
            </Text>
          </View>
          <View style={[styles.item, styles.lastItem]}>
            <Text style={styles.label}>Display Name</Text>
            <Text style={styles.value}>{user?.displayName || 'Not set'}</Text>
          </View>
        </View>

        <View style={[cardStyles.card, styles.section]}>
          <TouchableOpacity
            style={styles.quickAction}
            onPress={handleAddTransaction}
            activeOpacity={0.7}
          >
            <View style={styles.tile}>
              <Ionicons name="add" size={24} color={C.primary} />
            </View>
            <Text style={styles.quickActionLabel}>Add Transaction</Text>
            <Ionicons name="chevron-forward" size={18} color={C.textLight} />
          </TouchableOpacity>
        </View>

        <View style={[cardStyles.card, styles.section]}>
          <SectionTitle icon="compass" title="Guided tour" />
          <View style={[styles.item, styles.itemCentered]}>
            <Text style={styles.label}>Show tour on every login</Text>
            <Switch
              value={everyLogin}
              onValueChange={setEveryLogin}
              trackColor={{ false: C.grayBorder, true: C.primary }}
              thumbColor={C.white}
              testID="tour-every-login-switch"
            />
          </View>
          <TouchableOpacity
            style={[styles.item, styles.itemCentered]}
            onPress={handleReplayTour}
            activeOpacity={0.7}
            testID="tour-replay"
          >
            <Text style={styles.label}>Replay tour now</Text>
            <Ionicons name="chevron-forward" size={18} color={C.textLight} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.item, styles.itemCentered, styles.lastItem]}
            onPress={handleReplayTransactionsGuide}
            activeOpacity={0.7}
            testID="tour-replay-transactions"
          >
            <Text style={styles.label}>Replay transactions guide</Text>
            <Ionicons name="chevron-forward" size={18} color={C.textLight} />
          </TouchableOpacity>
        </View>

        {savedAccounts.length > 0 && (
          <View style={[cardStyles.card, styles.section]}>
            <SectionTitle icon="people" title="Accounts on this device" />
            {savedAccounts.map((account) => {
              const current = isCurrentUser(account);
              return (
                <View
                  key={account.userId}
                  style={[styles.accountItem, current && styles.accountItemCurrent]}
                >
                  <View style={[styles.accountAvatar, current && styles.accountAvatarCurrent]}>
                    <Text
                      style={[styles.accountAvatarText, current && styles.accountAvatarTextCurrent]}
                    >
                      {(account.email || '?').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.accountEmail} numberOfLines={1}>
                    {account.email}
                  </Text>
                  {!current && (
                    <TouchableOpacity
                      style={styles.accountSwitch}
                      onPress={() => handleSwitch(account)}
                    >
                      <Ionicons name="swap-horizontal" size={14} color={C.white} />
                      <Text style={styles.accountSwitchText}>Switch</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </View>
        )}

        <TouchableOpacity style={styles.signOutButton} onPress={signOut} testID="sign-out-button">
          <Ionicons name="log-out-outline" size={20} color={C.white} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
