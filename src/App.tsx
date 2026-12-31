import { Ionicons } from '@react-native-vector-icons/ionicons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import AddTransactionScreen from '@screens/AddTransactionScreen';
import EditTransactionScreen from '@screens/EditTransactionScreen';
import HomeScreen from '@screens/HomeScreen';
import LoginScreen from '@screens/LoginScreen';
import RecurringScreen from '@screens/RecurringScreen';
import SettingsScreen from '@screens/SettingsScreen';
import TransactionListScreen from '@screens/TransactionListScreen';
import ProfileTabIcon from '@components/ProfileTabIcon';
import TabBarLabel from '@components/TabBarLabel';
import TourCard from '@components/TourCard';
import { TAB_BAR_CLEARANCE, TAB_BAR_HEIGHT, TAB_BAR_INSET } from '@theme/index';
import firebaseService from '@services/firebase';
import * as deviceUsersService from '@services/deviceUsers';
import { getDeviceId } from '@utils/device';
import { installNoPageScroll, useWebKeyboard } from '@utils/useWebKeyboard';
import { useAuthStore } from '@store/index';
import { useTourStore } from '@store/tourStore';
import { shouldShowTour } from '@utils/tour';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

const C = { white: '#fff', shadow: '#1a1a2e', bg: '#F5F7FA' };

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const styles = StyleSheet.create({
  gestureRoot: {
    flex: 1,
  },
  loadingContainer: {
    alignItems: 'center',
    backgroundColor: C.white,
    flex: 1,
    justifyContent: 'center',
  },
  // Web, keyboard open: pin the app to the layout viewport, then useWebKeyboard's offset
  // moves it onto the visible area above the keyboard.
  pinnedToKeyboard: {
    flex: 0,
    left: 0,
    position: 'fixed' as 'absolute',
    right: 0,
    top: 0,
  },
  // The tab bar floats over the scene: keep every tab's content clear of it.
  sceneClearOfTabBar: {
    backgroundColor: C.bg,
    paddingBottom: TAB_BAR_CLEARANCE,
  },
  tabBar: {
    backgroundColor: C.white,
    borderRadius: 28,
    borderTopWidth: 0,
    bottom: TAB_BAR_INSET,
    elevation: 8,
    height: TAB_BAR_HEIGHT,
    left: TAB_BAR_INSET,
    paddingBottom: 8,
    paddingTop: 8,
    position: 'absolute',
    right: TAB_BAR_INSET,
    shadowColor: C.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
  },
  tabsRoot: {
    flex: 1,
  },
});

function AddTransactionHeaderLeft(): React.ReactElement {
  const navigation = useNavigation();
  return (
    <TouchableOpacity onPress={() => navigation.navigate('Dashboard' as never)}>
      <Ionicons name="chevron-back" size={24} color="#00BFA5" />
    </TouchableOpacity>
  );
}

function HomeTabNavigator() {
  const { keyboardOpen } = useWebKeyboard();
  const tourActive = useTourStore((state) => state.active);
  return (
    <View style={styles.tabsRoot}>
      <Tab.Navigator
        // Web, keyboard open: the tab bar is hidden, so no clearance is needed.
        sceneContainerStyle={keyboardOpen ? undefined : styles.sceneClearOfTabBar}
        screenOptions={{
          tabBarActiveTintColor: '#00BFA5',
          tabBarInactiveTintColor: '#999',
          tabBarStyle: styles.tabBar,
          // Web: hide the tab bar so the input bar sits directly on the keyboard.
          ...(keyboardOpen && { tabBarStyle: { display: 'none' } }),
        }}
      >
        <Tab.Screen
          name="Dashboard"
          component={HomeScreen}
          options={{
            headerShown: false,
            tabBarLabel: ({ focused, color }) => (
              <TabBarLabel label="Dashboard" focused={focused} color={color} />
            ),
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="home-outline" size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Transactions"
          component={TransactionListScreen}
          options={{
            headerShown: false,
            tabBarLabel: ({ focused, color }) => (
              <TabBarLabel label="Transactions" focused={focused} color={color} />
            ),
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="list-outline" size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Recurring"
          component={RecurringScreen}
          options={{
            headerShown: false,
            tabBarLabel: ({ focused, color }) => (
              <TabBarLabel label="Recurring" focused={focused} color={color} />
            ),
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="repeat-outline" size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Settings"
          component={SettingsScreen}
          options={{
            headerShown: false,
            tabBarLabel: ({ focused, color }) => (
              <TabBarLabel label="Settings" focused={focused} color={color} />
            ),
            tabBarIcon: ({ color, size, focused }) => (
              <ProfileTabIcon color={color} size={size} focused={focused} />
            ),
          }}
        />
        <Tab.Screen
          name="AddTransaction"
          component={AddTransactionScreen}
          options={{
            headerShown: true,
            title: 'Add Transaction',
            headerLeft: () => <AddTransactionHeaderLeft />,
            tabBarButton: () => null,
          }}
        />
      </Tab.Navigator>
      {tourActive && <TourCard />}
    </View>
  );
}

export default function App(): React.ReactElement {
  const { user, setUser, setSelectedUser, setSavedAccounts } = useAuthStore();
  const [isInitializing, setIsInitializing] = useState(true);
  const savedDeviceUserId = useRef<string | null>(null);
  const { visibleHeight, visibleTop } = useWebKeyboard();
  // Load the icon font explicitly: on web, Expo's dynamic font loading is unavailable,
  // so without this every Ionicons glyph renders as an empty box.
  const [fontsLoaded] = useFonts({
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    Ionicons: require('@react-native-vector-icons/ionicons/fonts/Ionicons.ttf'),
  });

  useEffect(() => installNoPageScroll(), []);

  useEffect(() => {
    const initializeApp = async () => {
      console.info('Initializing app123...');
      try {
        await firebaseService.initialize();
        console.info('Firebase initialized successfully');
        useTourStore.getState().loadEveryLogin();

        const deviceId = await getDeviceId();
        const accounts = await deviceUsersService.getDeviceUsers(deviceId);
        setSavedAccounts(accounts);

        // Listen to auth state changes
        const unsubscribe = firebaseService.onAuthStateChanged((authUser) => {
          setUser(authUser);
          if (authUser) {
            setSelectedUser(authUser);
            // Persist the device account for every auth path (email, Google
            // popup/redirect, session restore). saveDeviceUser is an idempotent
            // upsert, so repeat emissions for the same user are skipped.
            if (authUser.id !== savedDeviceUserId.current) {
              savedDeviceUserId.current = authUser.id;
              (async () => {
                const deviceId = await getDeviceId();
                await deviceUsersService.saveDeviceUser(
                  deviceId,
                  authUser.id,
                  authUser.email,
                  authUser.displayName
                );
                setSavedAccounts(await deviceUsersService.getDeviceUsers(deviceId));
              })().catch(() => {});
              // Guided tour: first login of this account on this device, or every login
              // when the Settings switch is on.
              shouldShowTour(authUser.id)
                .then((show) => {
                  if (show) useTourStore.getState().start(authUser.id);
                })
                .catch(() => {});
            }
          } else {
            savedDeviceUserId.current = null;
          }
          setIsInitializing(false);
        });

        // Complete a pending Google redirect sign-in (mobile web / popup-blocked
        // fallback). Must run after the auth listener is attached so the signed-in
        // user flows through onAuthStateChanged like every other auth path.
        useAuthStore
          .getState()
          .completeGoogleRedirect()
          .catch((redirectError) =>
            console.error('Google redirect sign-in failed:', redirectError)
          );

        return () => {
          unsubscribe();
        };
      } catch (error) {
        console.error('App initialization error 1 2:', error);
        setIsInitializing(false);
      }
    };

    initializeApp();
  }, [setUser, setSelectedUser, setSavedAccounts]);

  if (isInitializing || !fontsLoaded) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#00BFA5" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView
      style={[
        styles.gestureRoot,
        visibleHeight != null && [
          styles.pinnedToKeyboard,
          { height: visibleHeight, transform: [{ translateY: visibleTop }] },
        ],
      ]}
    >
      <NavigationContainer>
        <Stack.Navigator>
          {user ? (
            <>
              <Stack.Screen
                name="Main"
                component={HomeTabNavigator}
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="EditTransaction"
                component={EditTransactionScreen}
                options={{ headerShown: false }}
              />
            </>
          ) : (
            <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </GestureHandlerRootView>
  );
}
