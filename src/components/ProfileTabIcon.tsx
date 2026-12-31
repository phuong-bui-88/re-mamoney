import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { C } from '@theme/index';
import { useAuthStore } from '@store/index';

interface ProfileTabIconProps {
  color: string;
  size: number;
  focused?: boolean;
}

/** Settings tab icon: the signed-in user's avatar so the active account is visible. */
export default function ProfileTabIcon({
  color,
  size,
  focused,
}: ProfileTabIconProps): React.ReactElement {
  const user = useAuthStore((state) => state.selectedUser ?? state.user);
  const circle = { width: size, height: size, borderRadius: size / 2 };

  if (user?.photoURL) {
    return (
      <Image
        source={{ uri: user.photoURL }}
        style={[styles.avatar, circle, focused && styles.focusedRing]}
        testID="profile-tab-avatar"
      />
    );
  }

  const initial = (user?.displayName || user?.email || '').trim().charAt(0).toUpperCase();
  if (initial) {
    return (
      <View
        style={[styles.initialCircle, circle, focused && styles.focusedRing]}
        testID="profile-tab-initial"
      >
        <Text style={styles.initialText}>{initial}</Text>
      </View>
    );
  }

  return <Ionicons name="person-outline" size={size} color={color} testID="profile-tab-icon" />;
}

const styles = StyleSheet.create({
  avatar: {
    backgroundColor: C.grayLight,
  },
  focusedRing: {
    borderColor: C.primary,
    borderWidth: 1.5,
  },
  initialCircle: {
    alignItems: 'center',
    backgroundColor: C.primaryLight,
    justifyContent: 'center',
  },
  initialText: {
    color: C.primary,
    fontSize: 12,
    fontWeight: '800',
  },
});
