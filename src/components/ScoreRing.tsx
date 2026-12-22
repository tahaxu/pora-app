import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useI18n } from '../i18n';
import { COLORS } from '../theme/theme';
import type { VerdictTone } from '../types/inci';

interface ScoreRingProps {
  score: number;
  tone: VerdictTone;
  size?: number;
  strokeWidth?: number;
}

const TONE_COLOR_MAP: Record<VerdictTone, string> = {
  danger: COLORS.coral,
  warning: COLORS.amber,
  safe: COLORS.emeraldGlow,
};

export const ScoreRing: React.FC<ScoreRingProps> = ({
  score,
  tone,
  size = 96,
  strokeWidth = 8,
}) => {
  const { t } = useI18n();
  const clamped = Math.max(0, Math.min(100, score));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);
  const strokeColor = TONE_COLOR_MAP[tone];
  const center = size / 2;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={COLORS.forestTrack}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          fill="none"
          rotation={-90}
          origin={`${center}, ${center}`}
        />
      </Svg>
      <View style={styles.labelWrap} pointerEvents="none">
        <Text style={[styles.scoreText, { color: strokeColor }]}>
          {Math.round(clamped)}
        </Text>
        <Text style={styles.outOfText}>{t('result.outOf100')}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreText: {
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 32,
    letterSpacing: -0.5,
  },
  outOfText: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textOnDarkMuted,
    marginTop: 1,
  },
});
