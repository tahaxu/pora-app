import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, RADIUS, SERIF_FONT, SPACING } from '../theme/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Welcome'>;

const FEATURES: { icon: keyof typeof Ionicons.glyphMap; text: string }[] = [
  { icon: 'scan-outline', text: 'Scan any ingredient list in seconds' },
  { icon: 'sparkles-outline', text: 'Get a score made for your skin' },
  {
    icon: 'shield-checkmark-outline',
    text: 'Spot pore-clogging & fungal acne triggers',
  },
];

export const WelcomeScreen: React.FC<Props> = ({ navigation }) => {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <View style={styles.flex}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Top Brand Row */}
          <View style={styles.topRow}>
            <View style={styles.brandBadge}>
              <View style={styles.brandIconCircle}>
                <Ionicons name="leaf" size={14} color={COLORS.forestBg} />
              </View>
              <Text style={styles.brandName}>PoreCheck</Text>
            </View>
            <Text style={styles.tagline}>Clinical INCI AI</Text>
          </View>

          {/* Hero Editorial Title */}
          <Text style={styles.headline}>
            Know what’s in your skincare before it breaks you out.
          </Text>

          {/* Live Preview Card */}
          <View style={styles.previewCard}>
            <View style={styles.previewHeader}>
              <View style={styles.previewTitleWrap}>
                <Text style={styles.previewEyebrow}>
                  LIVE LABEL SCAN PREVIEW
                </Text>
                <Text style={styles.previewProduct}>
                  Daily Moisturizer • 50 ml
                </Text>
              </View>
              <View style={styles.scoreBadge}>
                <Text style={styles.scoreBadgeText}>38 / 100</Text>
              </View>
            </View>

            <View style={styles.ingredientRowDanger}>
              <View style={styles.ingredientLeft}>
                <View style={[styles.dot, { backgroundColor: COLORS.coral }]} />
                <Text style={styles.ingredientName}>Isopropyl Myristate</Text>
              </View>
              <View style={styles.pillDanger}>
                <Text style={styles.pillDangerText}>5/5 Pore Clogger</Text>
              </View>
            </View>

            <View style={styles.ingredientRowSafe}>
              <View style={styles.ingredientLeft}>
                <View
                  style={[styles.dot, { backgroundColor: COLORS.emerald }]}
                />
                <Text style={styles.ingredientName}>Niacinamide</Text>
              </View>
              <View style={styles.pillSafe}>
                <Text style={styles.pillSafeText}>Safe</Text>
              </View>
            </View>
          </View>

          {/* Feature Checklist */}
          <View style={styles.featuresList}>
            {FEATURES.map((item) => (
              <View key={item.text} style={styles.featureRow}>
                <View style={styles.featureIconCircle}>
                  <Ionicons
                    name={item.icon}
                    size={16}
                    color={COLORS.emeraldGlow}
                  />
                </View>
                <Text style={styles.featureText}>{item.text}</Text>
              </View>
            ))}
          </View>
        </ScrollView>

        {/* Bottom CTA */}
        <View style={styles.bottomArea}>
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() =>
              navigation.navigate('OnboardingSkinType', { mode: 'onboarding' })
            }
            style={styles.ctaBtn}
          >
            <Text style={styles.ctaText}>Get started</Text>
            <Ionicons name="arrow-forward" size={19} color={COLORS.textOnDark} />
          </TouchableOpacity>
          <Text style={styles.caption}>Takes 1 minute • No account needed</Text>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.forestBg,
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.xxl,
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.forestSurface,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.pill,
    paddingLeft: 6,
    paddingRight: 14,
    paddingVertical: 5,
  },
  brandIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.emeraldGlow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  tagline: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.emeraldGlow,
  },
  headline: {
    fontSize: 34,
    lineHeight: 41,
    fontWeight: '700',
    color: COLORS.textOnDark,
    fontFamily: SERIF_FONT,
    letterSpacing: -0.4,
    marginBottom: SPACING.xxl,
  },
  previewCard: {
    backgroundColor: COLORS.labelBg,
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    gap: SPACING.sm,
    marginBottom: SPACING.xxl,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginBottom: 6,
  },
  previewTitleWrap: {
    flex: 1,
  },
  previewEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: COLORS.emeraldText,
    marginBottom: 3,
  },
  previewProduct: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  scoreBadge: {
    backgroundColor: COLORS.coralSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  scoreBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.coralText,
  },
  ingredientRowDanger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
    gap: SPACING.sm,
  },
  ingredientRowSafe: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.safeBorder,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
    gap: SPACING.sm,
  },
  ingredientLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  ingredientName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  pillDanger: {
    backgroundColor: COLORS.coral,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillDangerText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  pillSafe: {
    backgroundColor: COLORS.emerald,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  pillSafeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  featuresList: {
    gap: SPACING.md,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  featureIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.forestSurface,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.textOnDark,
  },
  bottomArea: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.emerald,
    borderRadius: RADIUS.xl,
    paddingVertical: 16,
  },
  ctaText: {
    fontSize: 16.5,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  caption: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textOnDarkMuted,
    textAlign: 'center',
    marginTop: 10,
  },
});
