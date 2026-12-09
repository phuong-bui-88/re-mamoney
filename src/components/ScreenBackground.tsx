import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { C } from '@theme/index';

/** Soft mint wave in the top-right corner, drawn behind a screen's content. */
export default function ScreenBackground(): React.ReactElement {
  return (
    <View style={styles.wrap} pointerEvents="none" testID="screen-bg-wave">
      <Svg width={280} height={240} viewBox="0 0 280 240">
        <Defs>
          <LinearGradient id="waveFade" x1="1" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={C.primary} stopOpacity={0.1} />
            <Stop offset="1" stopColor={C.primary} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path
          d="M280 0 H90 C120 40 150 70 200 90 C240 106 262 150 280 200 Z"
          fill={C.primary}
          fillOpacity={0.06}
        />
        <Path
          d="M280 40 C230 60 200 110 210 160 C216 196 250 220 280 240 Z"
          fill="url(#waveFade)"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    right: 0,
    top: 0,
  },
});
