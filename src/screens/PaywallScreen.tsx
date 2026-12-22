import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp } from '../context/AppContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, RADIUS, SERIF_FONT, SPACING } from '../theme/theme';
import type { ProPlan } from '../types/inci';

type Props = NativeStackScreenProps<RootStackParamList, 'Paywall'>;

const PLAN_OPTIONS: {
  key: ProPlan;
  title: string;
  subtitle: string;
  price: string;
  unit: string;
  weeklyEquiv: string;
  badge?: string;
}[] = [
  {
    key: 'yearly',
    title: 'Yearly',
    subtitle: '5-day free trial included',
    price: '$54.99',
    unit: '/ year',
    weeklyEquiv: '$1.06 / week',
    badge: 'BEST VALUE',
  },
  {
    key: 'monthly',
    title: 'Monthly',
    subtitle: 'Standard billing',
    price: '$13.99',
    unit: '/ month',
    weeklyEquiv: '$3.50 / week',
  },
  {
    key: 'weekly',
    title: 'Weekly',
    subtitle: 'Standard billing',
    price: '$4.99',
    unit: '/ week',
    weeklyEquiv: 'Billed weekly',
  },
];

export const PaywallScreen: React.FC<Props> = ({ navigation, route }) => {
  const mode = route.params?.mode ?? 'onboarding';
  const insets = useSafeAreaInsets();
  const { proPlan, isPro, activatePro, completeOnboarding, restorePurchases } =
    useApp();

  const [selectedPlan, setSelectedPlan] = useState<ProPlan>(proPlan);
  const [infoModal, setInfoModal] = useState<{
    title: string;
    body: string;
  } | null>(null);

  const exitToMain = () => {
    if (mode === 'manage') {
      navigation.goBack();
    } else {
      completeOnboarding();
      navigation.reset({
        index: 0,
        routes: [{ name: 'MainTabs', params: { screen: 'Scan' } }],
      });
    }
  };

  const handleStartPlan = () => {
    activatePro(selectedPlan);
    exitToMain();
  };

  const handleRestore = () => {
    const found = restorePurchases();
    setInfoModal({
      title: 'Restore Purchases',
      body: found
        ? 'Your PoreCheck Pro access is already active on this device.'
        : 'No previous App Store or Google Play subscription was found in this local preview build.',
    });
  };

  const selectedObj =
    PLAN_OPTIONS.find((item) => item.key === selectedPlan) ?? PLAN_OPTIONS[0];

  const ctaLabel =
    selectedPlan === 'yearly'
      ? mode === 'manage' && isPro && proPlan === 'yearly'
        ? 'Keep Yearly Trial'
        : 'Try free for 5 days'
      : mode === 'manage' && isPro
        ? `Switch to ${selectedObj.title}`
        : `Start ${selectedObj.title} Plan`;

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Curved Dark Forest Hero Header */}
        <View
          style={[
            styles.darkHeader,
            { paddingTop: Math.max(insets.top, 16) + 4 },
          ]}
        >
          <View style={styles.topRow}>
            <View style={styles.proBadge}>
              <Ionicons
                name="ribbon-outline"
                size={14}
                color={COLORS.emeraldGlow}
              />
              <Text style={styles.proBadgeText}>PORECHECK PRO</Text>
            </View>
            <TouchableOpacity
              accessibilityLabel="Close paywall"
              activeOpacity={0.82}
              onPress={exitToMain}
              style={styles.closeCircle}
            >
              <Ionicons name="close" size={18} color={COLORS.textOnDark} />
            </TouchableOpacity>
          </View>

          <Text style={styles.headline}>
            Never miss an acne trigger again
          </Text>

          {/* Trial Timeline */}
          <View style={styles.timelineCard}>
            <View style={styles.timelineRow}>
              <View style={[styles.timelineIcon, styles.timelineIconActive]}>
                <Ionicons name="checkmark" size={13} color={COLORS.textOnDark} />
              </View>
              <Text style={styles.timelineTextBold}>
                Today: Full access unlocked
              </Text>
              <Text style={styles.timelinePrice}>$0.00</Text>
            </View>

            <View style={styles.timelineRow}>
              <View style={styles.timelineIcon}>
                <Ionicons
                  name="notifications-outline"
                  size={13}
                  color={COLORS.emeraldGlow}
                />
              </View>
              <Text style={styles.timelineText}>
                Day 4: Reminder notification sent
              </Text>
            </View>

            <View style={styles.timelineRow}>
              <View style={styles.timelineIcon}>
                <Ionicons
                  name="star-outline"
                  size={13}
                  color={COLORS.textOnDarkMuted}
                />
              </View>
              <Text style={styles.timelineText}>
                Day 5: {selectedObj.title} plan starts (cancel anytime)
              </Text>
            </View>
          </View>
        </View>

        {/* Plan Selector */}
        <View style={styles.plansWrap}>
          {PLAN_OPTIONS.map((plan) => {
            const active = selectedPlan === plan.key;
            return (
              <TouchableOpacity
                key={plan.key}
                activeOpacity={0.86}
                onPress={() => setSelectedPlan(plan.key)}
                style={[styles.planCard, active && styles.planCardActive]}
              >
                {plan.badge && (
                  <View style={styles.bestValueBadge}>
                    <Text style={styles.bestValueText}>{plan.badge}</Text>
                  </View>
                )}

                <View
                  style={[styles.radio, active && styles.radioActive]}
                >
                  {active && <View style={styles.radioInner} />}
                </View>

                <View style={styles.planLeft}>
                  <Text style={styles.planTitle}>{plan.title}</Text>
                  <Text style={styles.planSubtitle}>{plan.subtitle}</Text>
                </View>

                <View style={styles.planRight}>
                  <Text style={styles.planPrice}>
                    {plan.price}
                    <Text style={styles.planUnit}>{plan.unit}</Text>
                  </Text>
                  <Text style={styles.planEquiv}>{plan.weeklyEquiv}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Bottom Sticky CTA */}
      <View
        style={[
          styles.bottomArea,
          { paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={handleStartPlan}
          style={styles.ctaBtn}
        >
          <Text style={styles.ctaText}>{ctaLabel}</Text>
        </TouchableOpacity>

        <Text style={styles.billingCaption}>
          {selectedPlan === 'yearly'
            ? '5 days free, then $54.99/year. Cancel anytime in your store account.'
            : `${selectedObj.price}${selectedObj.unit}. Simulated local preview — no real charge.`}
        </Text>

        <View style={styles.linksRow}>
          <TouchableOpacity onPress={handleRestore} hitSlop={8}>
            <Text style={styles.linkText}>Restore purchases</Text>
          </TouchableOpacity>
          <Text style={styles.linkDot}>•</Text>
          <TouchableOpacity
            hitSlop={8}
            onPress={() =>
              setInfoModal({
                title: 'Terms of Use',
                body: 'PoreCheck is an informational skincare ingredient analysis tool. This Expo Go & web preview simulates subscription selection locally without billing your card.',
              })
            }
          >
            <Text style={styles.linkText}>Terms</Text>
          </TouchableOpacity>
          <Text style={styles.linkDot}>•</Text>
          <TouchableOpacity
            hitSlop={8}
            onPress={() =>
              setInfoModal({
                title: 'Privacy Policy',
                body: 'Your skin profile, saved shelf, and ingredient scans are stored locally on your device using AsyncStorage. No account is required.',
              })
            }
          >
            <Text style={styles.linkText}>Privacy</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Modal
        visible={infoModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setInfoModal(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setInfoModal(null)}
        >
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <Text style={styles.modalTitle}>{infoModal?.title}</Text>
            <Text style={styles.modalBody}>{infoModal?.body}</Text>
            <TouchableOpacity
              style={styles.modalBtn}
              onPress={() => setInfoModal(null)}
            >
              <Text style={styles.modalBtnText}>Got it</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.creamBg,
  },
  scrollContent: {
    paddingBottom: SPACING.xl,
  },
  darkHeader: {
    backgroundColor: COLORS.forestBg,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xxl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  proBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.forestSurface,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  proBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: COLORS.textOnDark,
  },
  closeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.forestSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headline: {
    fontSize: 31,
    lineHeight: 37,
    fontWeight: '700',
    color: COLORS.textOnDark,
    fontFamily: SERIF_FONT,
    marginBottom: SPACING.lg,
  },
  timelineCard: {
    backgroundColor: COLORS.forestSurface,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  timelineIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.forestTrack,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineIconActive: {
    backgroundColor: COLORS.emerald,
  },
  timelineTextBold: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  timelineText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textOnDarkMuted,
  },
  timelinePrice: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.emeraldGlow,
  },
  plansWrap: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xxl,
    gap: SPACING.md,
  },
  planCard: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    paddingHorizontal: SPACING.md,
    paddingVertical: 18,
  },
  planCardActive: {
    borderColor: COLORS.emerald,
    backgroundColor: '#F5FBF8',
  },
  bestValueBadge: {
    position: 'absolute',
    top: -10,
    right: 16,
    backgroundColor: COLORS.emerald,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  bestValueText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: COLORS.textOnDark,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.8,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.emerald,
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.textOnDark,
  },
  planLeft: {
    flex: 1,
  },
  planTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  planSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  planRight: {
    alignItems: 'flex-end',
  },
  planPrice: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  planUnit: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  planEquiv: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
    marginTop: 2,
  },
  bottomArea: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
    backgroundColor: COLORS.creamBg,
  },
  ctaBtn: {
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.xl,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  billingCaption: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 10,
  },
  linksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  linkDot: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.backdrop,
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  modalCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    gap: SPACING.sm,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    fontFamily: SERIF_FONT,
  },
  modalBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  modalBtn: {
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  modalBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
});
