import React from 'react';
import { StyleSheet, View } from 'react-native';

interface CardSparkParticlesProps {
  color: string;
  isDark: boolean;
}

export const CardSparkParticles: React.FC<CardSparkParticlesProps> = ({ color, isDark }) => {
  const op = isDark ? 0.36 : 0.22;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View
        style={{
          position: 'absolute',
          top: 14,
          right: 18,
          width: 7,
          height: 7,
          borderRadius: 1.5,
          backgroundColor: color,
          opacity: op,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 38,
          left: 16,
          width: 5,
          height: 5,
          borderRadius: 2.5,
          backgroundColor: color,
          opacity: op * 0.9,
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 48,
          right: 14,
          width: 6,
          height: 6,
          borderRadius: 1.5,
          backgroundColor: color,
          opacity: op,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 22,
          left: '46%',
          width: 4,
          height: 4,
          borderRadius: 2,
          backgroundColor: color,
          opacity: op * 0.85,
        }}
      />
    </View>
  );
};
