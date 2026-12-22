import React, { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as StoreReview from 'expo-store-review';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LegalModal } from '../components/LegalModal';
import {
  FREE_SCAN_LIMIT,
  FREE_SEARCH_LIMIT,
  useApp,
} from '../context/AppContext';
import {
  SUPPORTED_LANGUAGES,
  concernLabel,
  getLanguageMeta,
  skinTypeLabel,
  useI18n,
} from '../i18n';
import type { MainTabParamList, RootStackParamList } from '../navigation/types';
import { COLORS, RADIUS, SERIF_FONT, SHADOW, SPACING } from '../theme/theme';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Profile'>,
  NativeStackScreenProps<RootStackParamList>
>;

export const ProfileScreen: React.FC<Props> = ({ navigation }) => {
  const {
    profile,
    isPro,
    proPlan,
    freeScansRemaining,
    freeSearchesRemaining,
    restorePurchases,
    resetOnboarding,
    clearAllData,
  } = useApp();
  const { t, language, setLanguage } = useI18n();
  const currentLangMeta = getLanguageMeta(language);

  const [infoModal, setInfoModal] = useState<{
    title: string;
    body: string;
  } | null>(null);
  const [legalModalVisible, setLegalModalVisible] = useState(false);
  const [clearModalVisible, setClearModalVisible] = useState(false);
  const [languageModalVisible, setLanguageModalVisible] = useState(false);
  const [rateModalVisible, setRateModalVisible] = useState(false);
  const [rating, setRating] = useState(5);
  const [ratingSubmitted, setRatingSubmitted] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  const localizedPlan =
    proPlan === 'yearly'
      ? t('paywall.yearly.title')
      : proPlan === 'monthly'
        ? t('paywall.monthly.title')
        : t('paywall.weekly.title');

  const proSubtitle = isPro
    ? proPlan === 'yearly'
      ? t('profile.proActiveYearly')
      : t('profile.proActivePlan', { plan: localizedPlan })
    : t('profile.proFree', {
        scans: freeScansRemaining,
        scanLimit: FREE_SCAN_LIMIT,
        searches: freeSearchesRemaining,
        searchLimit: FREE_SEARCH_LIMIT,
      });

  const handleRestore = async () => {
    if (isRestoring) return;
    setIsRestoring(true);
    try {
      const res = await restorePurchases();
      if (!res.ok) {
        setInfoModal({
          title: t('profile.restoreTitle'),
          body: t('paywall.purchaseErrorBody'),
        });
        return;
      }
      setInfoModal({
        title: t('profile.restoreTitle'),
        body: res.isPro
          ? t('profile.restoreActive')
          : t('profile.restoreNone'),
      });
    } finally {
      setIsRestoring(false);
    }
  };

  const handleReplayOnboarding = () => {
    resetOnboarding();
    const rootNav = navigation.getParent<
      NativeStackScreenProps<RootStackParamList>['navigation']
    >();
    if (rootNav) {
      rootNav.reset({
        index: 0,
        routes: [{ name: 'Welcome' }],
      });
    }
  };

  const handleConfirmClearData = async () => {
    await clearAllData();
    setClearModalVisible(false);
    setInfoModal({
      title: t('profile.clearDataDoneTitle'),
      body: t('profile.clearDataDoneBody'),
    });
  };

  const handleRateApp = async () => {
    if (Platform.OS !== 'web') {
      try {
        if (await StoreReview.isAvailableAsync()) {
          await StoreReview.requestReview();
          return;
        }
      } catch {
        // Fall back to the in-app rating modal when native review fails.
      }
    }
    setRatingSubmitted(false);
    setRateModalVisible(true);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <Text style={styles.headline}>{t('profile.headline')}</Text>
          <Text style={styles.passportLabel}>{t('profile.passport')}</Text>
        </View>

        {/* Skin Type Card */}
        <View style={styles.card}>
          <View style={styles.cardTextCol}>
            <Text style={styles.eyebrow}>{t('profile.skinTypeEyebrow')}</Text>
            <Text style={styles.cardValue}>
              {skinTypeLabel(t, profile.skinType)}
            </Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() =>
              navigation.navigate('OnboardingSkinType', { mode: 'edit' })
            }
            style={styles.editPill}
          >
            <Text style={styles.editPillText}>{t('common.edit')}</Text>
          </TouchableOpacity>
        </View>

        {/* Concerns Card */}
        <View style={styles.card}>
          <View style={styles.cardTextCol}>
            <Text style={styles.eyebrow}>{t('profile.concernsEyebrow')}</Text>
            {profile.concerns.length > 0 ? (
              <View style={styles.concernsWrap}>
                {profile.concerns.map((concern) => (
                  <View key={concern} style={styles.concernPill}>
                    <Text style={styles.concernPillText}>
                      {concernLabel(t, concern)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.emptyConcerns}>
                {t('profile.noConcerns')}
              </Text>
            )}
          </View>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() =>
              navigation.navigate('OnboardingConcerns', { mode: 'edit' })
            }
            style={styles.editPill}
          >
            <Text style={styles.editPillText}>{t('common.edit')}</Text>
          </TouchableOpacity>
        </View>

        {/* PoreCheck Pro Card */}
        <View style={styles.proCard}>
          <View style={styles.proTextCol}>
            <View style={styles.proTitleRow}>
              <Ionicons
                name="ribbon-outline"
                size={18}
                color={COLORS.emeraldGlow}
              />
              <Text style={styles.proTitle}>{t('profile.proTitle')}</Text>
            </View>
            <Text style={styles.proSubtitle}>{proSubtitle}</Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Paywall', { mode: 'manage' })}
            style={styles.manageBtn}
          >
            <Text style={styles.manageBtnText}>
              {isPro ? t('profile.manage') : t('profile.upgrade')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Settings List Card */}
        <View style={styles.settingsCard}>
          <SettingsRow
            icon="globe-outline"
            label={t('profile.language')}
            value={`${currentLangMeta.flag} ${currentLangMeta.nativeName}`}
            onPress={() => setLanguageModalVisible(true)}
          />
          <View style={styles.rowDivider} />
          <SettingsRow
            icon="refresh-outline"
            label={t('profile.restore')}
            onPress={() => void handleRestore()}
          />
          <View style={styles.rowDivider} />
          <SettingsRow
            icon="star-outline"
            label={t('profile.rate')}
            onPress={() => void handleRateApp()}
          />
          <View style={styles.rowDivider} />
          <SettingsRow
            icon="shield-checkmark-outline"
            label={t('profile.privacy')}
            onPress={() => setLegalModalVisible(true)}
          />
          <View style={styles.rowDivider} />
          <SettingsRow
            icon="warning-outline"
            label={t('profile.medical')}
            onPress={() =>
              setInfoModal({
                title: t('profile.medicalTitle'),
                body: t('profile.medicalBody'),
              })
            }
          />
          <View style={styles.rowDivider} />
          <SettingsRow
            icon="play-circle-outline"
            label={t('profile.replay')}
            onPress={handleReplayOnboarding}
          />
          <View style={styles.rowDivider} />
          <SettingsRow
            icon="trash-outline"
            label={t('profile.clearData')}
            danger
            onPress={() => setClearModalVisible(true)}
          />
        </View>

        <Text style={styles.versionFooter}>{t('profile.footer')}</Text>
      </ScrollView>

      <LegalModal
        visible={legalModalVisible}
        initialTab="privacy"
        onClose={() => setLegalModalVisible(false)}
      />

      {/* Clear All Data Confirmation Modal */}
      <Modal
        visible={clearModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setClearModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setClearModalVisible(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <Text style={styles.modalTitle}>
              {t('profile.clearDataTitle')}
            </Text>
            <Text style={styles.modalBody}>{t('profile.clearDataBody')}</Text>
            <View style={styles.confirmBtnRow}>
              <TouchableOpacity
                activeOpacity={0.82}
                style={styles.modalCancelBtn}
                onPress={() => setClearModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>
                  {t('common.cancel')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.modalDangerBtn}
                onPress={() => void handleConfirmClearData()}
              >
                <Text style={styles.modalBtnText}>
                  {t('profile.clearDataConfirm')}
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Language Selector Modal */}
      <Modal
        visible={languageModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLanguageModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setLanguageModalVisible(false)}
        >
          <Pressable style={styles.langModalCard} onPress={() => undefined}>
            <Text style={styles.modalTitle}>
              {t('profile.languageModalTitle')}
            </Text>
            <Text style={styles.modalBody}>
              {t('profile.languageModalSubtitle')}
            </Text>
            <ScrollView
              style={styles.langScroll}
              showsVerticalScrollIndicator={false}
            >
              {SUPPORTED_LANGUAGES.map((item) => {
                const active = item.code === language;
                return (
                  <TouchableOpacity
                    key={item.code}
                    activeOpacity={0.78}
                    onPress={() => {
                      setLanguage(item.code);
                      setLanguageModalVisible(false);
                    }}
                    style={[styles.langRow, active && styles.langRowActive]}
                  >
                    <Text style={styles.langFlag}>{item.flag}</Text>
                    <View style={styles.langNameCol}>
                      <Text
                        style={[
                          styles.langNative,
                          active && styles.langNativeActive,
                        ]}
                      >
                        {item.nativeName}
                      </Text>
                      {item.englishName !== item.nativeName && (
                        <Text style={styles.langEnglish}>
                          {item.englishName}
                        </Text>
                      )}
                    </View>
                    {active && (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={COLORS.emerald}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity
              style={styles.modalBtn}
              onPress={() => setLanguageModalVisible(false)}
            >
              <Text style={styles.modalBtnText}>{t('common.close')}</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Info Modal */}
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
              <Text style={styles.modalBtnText}>{t('common.close')}</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Rate App Modal */}
      <Modal
        visible={rateModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRateModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setRateModalVisible(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <Text style={styles.modalTitle}>{t('profile.rateTitle')}</Text>
            {ratingSubmitted ? (
              <Text style={styles.modalBody}>
                {t('profile.rateThanks', { rating })}
              </Text>
            ) : (
              <>
                <Text style={styles.modalBody}>
                  {t('profile.ratePrompt')}
                </Text>
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity
                      key={star}
                      onPress={() => setRating(star)}
                      hitSlop={6}
                    >
                      <Ionicons
                        name={star <= rating ? 'star' : 'star-outline'}
                        size={32}
                        color={star <= rating ? COLORS.amber : COLORS.borderLight}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
            <TouchableOpacity
              style={styles.modalBtn}
              onPress={() => {
                if (ratingSubmitted) {
                  setRateModalVisible(false);
                } else {
                  setRatingSubmitted(true);
                }
              }}
            >
              <Text style={styles.modalBtnText}>
                {ratingSubmitted ? t('common.done') : t('profile.rateSubmit')}
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const SettingsRow: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  danger?: boolean;
  onPress: () => void;
}> = ({ icon, label, value, danger, onPress }) => (
  <TouchableOpacity
    activeOpacity={0.78}
    onPress={onPress}
    style={styles.settingsRow}
  >
    <Ionicons
      name={icon}
      size={18}
      color={danger ? COLORS.coral : COLORS.textSecondary}
    />
    <View style={styles.settingsTextCol}>
      <Text
        style={[styles.settingsLabel, danger && styles.settingsLabelDanger]}
      >
        {label}
      </Text>
    </View>
    {value ? <Text style={styles.settingsValue}>{value}</Text> : null}
    <Ionicons
      name="chevron-forward"
      size={17}
      color={danger ? COLORS.coral : COLORS.textMuted}
    />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.creamBg,
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xxl,
    gap: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  headline: {
    fontSize: 30,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontFamily: SERIF_FONT,
  },
  passportLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.md,
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: SPACING.lg,
    ...SHADOW,
  },
  cardTextCol: {
    flex: 1,
    gap: 8,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: COLORS.textMuted,
  },
  cardValue: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  concernsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  concernPill: {
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  concernPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  emptyConcerns: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontStyle: 'italic',
  },
  editPill: {
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  editPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  proCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    ...SHADOW,
  },
  proTextCol: {
    flex: 1,
    gap: 4,
  },
  proTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  proTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.textOnDark,
  },
  proSubtitle: {
    fontSize: 12.5,
    color: COLORS.textOnDarkMuted,
  },
  manageBtn: {
    backgroundColor: COLORS.forestTrack,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  manageBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  settingsCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    overflow: 'hidden',
    ...SHADOW,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 14,
  },
  settingsTextCol: {
    flex: 1,
  },
  settingsLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  settingsLabelDanger: {
    color: COLORS.coralText,
  },
  settingsValue: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.emeraldText,
  },
  rowDivider: {
    height: 1,
    backgroundColor: COLORS.borderSubtle,
    marginLeft: 50,
  },
  versionFooter: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: SPACING.xs,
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
    gap: SPACING.md,
  },
  confirmBtnRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: COLORS.neutralSoft,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  modalDangerBtn: {
    flex: 1,
    backgroundColor: COLORS.coral,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  langModalCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    gap: SPACING.sm,
    maxHeight: '80%',
  },
  langScroll: {
    marginVertical: SPACING.xs,
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: 11,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
  },
  langRowActive: {
    backgroundColor: COLORS.emeraldSoft,
  },
  langFlag: {
    fontSize: 22,
  },
  langNameCol: {
    flex: 1,
  },
  langNative: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  langNativeActive: {
    color: COLORS.emeraldText,
  },
  langEnglish: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    fontFamily: SERIF_FONT,
  },
  modalBody: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.xs,
  },
  modalBtn: {
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
});
