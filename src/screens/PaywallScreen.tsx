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
import { LegalModal, type LegalTab } from '../components/LegalModal';
import {
  FREE_SCAN_LIMIT,
  FREE_SEARCH_LIMIT,
  useApp,
} from '../context/AppContext';
import { useI18n, type TranslationKey } from '../i18n';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, RADIUS, SERIF_FONT, SPACING } from '../theme/theme';
import type { ProPlan } from '../types/inci';

type Props = NativeStackScreenProps<RootStackParamList, 'Paywall'>;

const PLAN_OPTIONS: {
  key: ProPlan;
  titleKey: TranslationKey;
  subtitleKey: TranslationKey;
  price: string;
  unitKey: TranslationKey;
  weeklyEquivPrice?: string;
  badgeKey?: TranslationKey;
}[] = [
  {
    key: 'yearly',
    titleKey: 'paywall.yearly.title',
    subtitleKey: 'paywall.yearly.subtitle',
    price: '$54.99',
    unitKey: 'paywall.unit.year',
    weeklyEquivPrice: '$1.06',
    badgeKey: 'paywall.yearly.badge',
  },
  {
    key: 'monthly',
    titleKey: 'paywall.monthly.title',
    subtitleKey: 'paywall.monthly.subtitle',
    price: '$13.99',
    unitKey: 'paywall.unit.month',
    weeklyEquivPrice: '$3.50',
  },
  {
    key: 'weekly',
    titleKey: 'paywall.weekly.title',
    subtitleKey: 'paywall.weekly.subtitle',
    price: '$4.99',
    unitKey: 'paywall.unit.week',
  },
];

export const PaywallScreen: React.FC<Props> = ({ navigation, route }) => {
  const mode = route.params?.mode ?? 'onboarding';
  const limitSource = route.params?.limitSource ?? 'scan';
  const insets = useSafeAreaInsets();
  const { proPlan, isPro, activatePro, completeOnboarding, restorePurchases } =
    useApp();
  const { t } = useI18n();

  const [selectedPlan, setSelectedPlan] = useState<ProPlan>(proPlan);
  const [infoModal, setInfoModal] = useState<{
    title: string;
    body: string;
  } | null>(null);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);

  const exitToMain = () => {
    if (mode === 'manage' || mode === 'limit') {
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
      title: t('paywall.restoreTitle'),
      body: found ? t('paywall.restoreActive') : t('paywall.restoreNone'),
    });
  };

  const selectedObj =
    PLAN_OPTIONS.find((item) => item.key === selectedPlan) ?? PLAN_OPTIONS[0];
  const selectedTitle = t(selectedObj.titleKey);
  const selectedUnit = t(selectedObj.unitKey);

  const ctaLabel =
    selectedPlan === 'yearly'
      ? mode === 'manage' && isPro && proPlan === 'yearly'
        ? t('paywall.cta.keepYearly')
        : t('paywall.cta.tryFree')
      : mode === 'manage' && isPro
        ? t('paywall.cta.switchTo', { plan: selectedTitle })
        : t('paywall.cta.startPlan', { plan: selectedTitle });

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
              <Text style={styles.proBadgeText}>{t('paywall.badge')}</Text>
            </View>
            <TouchableOpacity
              accessibilityLabel={t('paywall.closeLabel')}
              activeOpacity={0.82}
              onPress={exitToMain}
              style={styles.closeCircle}
            >
              <Ionicons name="close" size={18} color={COLORS.textOnDark} />
            </TouchableOpacity>
          </View>

          {mode === 'limit' && (
            <View style={styles.limitBanner}>
              <Ionicons name="lock-closed" size={13} color="#FFD0C4" />
              <Text style={styles.limitBannerText}>
                {limitSource === 'search'
                  ? t('paywall.searchLimitBanner', { limit: FREE_SEARCH_LIMIT })
                  : t('paywall.limitBanner', { limit: FREE_SCAN_LIMIT })}
              </Text>
            </View>
          )}

          <Text style={styles.headline}>{t('paywall.headline')}</Text>

          {/* Trial Timeline (Yearly) or Pro Benefits (Monthly / Weekly) */}
          <View style={styles.timelineCard}>
            {selectedPlan === 'yearly' ? (
              <>
                <View style={styles.timelineRow}>
                  <View style={[styles.timelineIcon, styles.timelineIconActive]}>
                    <Ionicons
                      name="checkmark"
                      size={13}
                      color={COLORS.textOnDark}
                    />
                  </View>
                  <Text style={styles.timelineTextBold}>
                    {t('paywall.timeline1')}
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
                  <Text style={styles.timelineText}>{t('paywall.timeline2')}</Text>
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
                    {t('paywall.timeline3', {
                      plan: selectedTitle,
                      price: selectedObj.price,
                      unit: ` ${selectedUnit.trim()}`,
                    })}
                  </Text>
                </View>
              </>
            ) : (
              <>
                <View style={styles.timelineRow}>
                  <View style={[styles.timelineIcon, styles.timelineIconActive]}>
                    <Ionicons
                      name="checkmark"
                      size={13}
                      color={COLORS.textOnDark}
                    />
                  </View>
                  <Text style={styles.timelineTextBold}>
                    {t('welcome.feature1')}
                  </Text>
                </View>

                <View style={styles.timelineRow}>
                  <View style={[styles.timelineIcon, styles.timelineIconActive]}>
                    <Ionicons
                      name="checkmark"
                      size={13}
                      color={COLORS.textOnDark}
                    />
                  </View>
                  <Text style={styles.timelineTextBold}>
                    {t('welcome.feature2')}
                  </Text>
                </View>

                <View style={styles.timelineRow}>
                  <View style={[styles.timelineIcon, styles.timelineIconActive]}>
                    <Ionicons
                      name="checkmark"
                      size={13}
                      color={COLORS.textOnDark}
                    />
                  </View>
                  <Text style={styles.timelineTextBold}>
                    {t('welcome.feature3')}
                  </Text>
                </View>
              </>
            )}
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
                {plan.badgeKey && (
                  <View style={styles.bestValueBadge}>
                    <Text style={styles.bestValueText}>
                      {t(plan.badgeKey)}
                    </Text>
                  </View>
                )}

                <View
                  style={[styles.radio, active && styles.radioActive]}
                >
                  {active && <View style={styles.radioInner} />}
                </View>

                <View style={styles.planLeft}>
                  <Text style={styles.planTitle}>{t(plan.titleKey)}</Text>
                  <Text style={styles.planSubtitle}>{t(plan.subtitleKey)}</Text>
                </View>

                <View style={styles.planRight}>
                  <Text style={styles.planPrice}>
                    {plan.price}{' '}
                    <Text style={styles.planUnit}>{t(plan.unitKey)}</Text>
                  </Text>
                  <Text style={styles.planEquiv}>
                    {plan.weeklyEquivPrice
                      ? t('paywall.equiv.week', {
                          price: plan.weeklyEquivPrice,
                        })
                      : t('paywall.equiv.billedWeekly')}
                  </Text>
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
            ? t('paywall.billing.yearly')
            : t('paywall.billing.standard', {
                price: selectedObj.price,
                unit: ` ${selectedUnit.trim()}`,
              })}
        </Text>

        <View style={styles.linksRow}>
          <TouchableOpacity onPress={handleRestore} hitSlop={8}>
            <Text style={styles.linkText}>{t('paywall.restore')}</Text>
          </TouchableOpacity>
          <Text style={styles.linkDot}>•</Text>
          <TouchableOpacity
            hitSlop={8}
            onPress={() => setLegalTab('privacy')}
          >
            <Text style={styles.linkText}>{t('paywall.privacy')}</Text>
          </TouchableOpacity>
          <Text style={styles.linkDot}>•</Text>
          <TouchableOpacity
            hitSlop={8}
            onPress={() => setLegalTab('terms')}
          >
            <Text style={styles.linkText}>{t('paywall.terms')}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <LegalModal
        visible={legalTab !== null}
        initialTab={legalTab ?? 'privacy'}
        onClose={() => setLegalTab(null)}
      />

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
              <Text style={styles.modalBtnText}>{t('common.gotIt')}</Text>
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
  limitBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(228, 94, 62, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(228, 94, 62, 0.45)',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: SPACING.sm,
  },
  limitBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFD0C4',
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
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  planUnit: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  planEquiv: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textMuted,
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
    flexWrap: 'wrap',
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
