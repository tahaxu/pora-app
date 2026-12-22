import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp } from '../context/AppContext';
import type { MainTabParamList, RootStackParamList } from '../navigation/types';
import { COLORS, RADIUS, SERIF_FONT, SHADOW, SPACING } from '../theme/theme';
import { SKIN_CONCERN_LABELS, SKIN_TYPE_LABELS } from '../types/inci';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Profile'>,
  NativeStackScreenProps<RootStackParamList>
>;

export const ProfileScreen: React.FC<Props> = ({ navigation }) => {
  const {
    profile,
    isPro,
    proPlan,
    geminiApiKey,
    setGeminiApiKey,
    restorePurchases,
    resetOnboarding,
  } = useApp();

  const [infoModal, setInfoModal] = useState<{
    title: string;
    body: string;
  } | null>(null);
  const [rateModalVisible, setRateModalVisible] = useState(false);
  const [rating, setRating] = useState(5);
  const [ratingSubmitted, setRatingSubmitted] = useState(false);

  const [aiModalVisible, setAiModalVisible] = useState(false);
  const [draftApiKey, setDraftApiKey] = useState(geminiApiKey);

  const proSubtitle = isPro
    ? proPlan === 'yearly'
      ? 'Free trial active • Yearly'
      : `Active • ${proPlan.charAt(0).toUpperCase() + proPlan.slice(1)} plan`
    : 'Free preview • Upgrade anytime';

  const handleRestore = () => {
    const found = restorePurchases();
    setInfoModal({
      title: 'Restore Purchases',
      body: found
        ? 'Your PoreCheck Pro membership is active on this device.'
        : 'No previous subscription was found in this local preview build.',
    });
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

  const handleOpenAiModal = () => {
    setDraftApiKey(geminiApiKey);
    setAiModalVisible(true);
  };

  const handleSaveApiKey = () => {
    setGeminiApiKey(draftApiKey.trim());
    setAiModalVisible(false);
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
          <Text style={styles.headline}>Profile</Text>
          <Text style={styles.passportLabel}>Skin Passport</Text>
        </View>

        {/* Skin Type Card */}
        <View style={styles.card}>
          <View style={styles.cardTextCol}>
            <Text style={styles.eyebrow}>SKIN TYPE</Text>
            <Text style={styles.cardValue}>
              {SKIN_TYPE_LABELS[profile.skinType]}
            </Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() =>
              navigation.navigate('OnboardingSkinType', { mode: 'edit' })
            }
            style={styles.editPill}
          >
            <Text style={styles.editPillText}>Edit</Text>
          </TouchableOpacity>
        </View>

        {/* Concerns Card */}
        <View style={styles.card}>
          <View style={styles.cardTextCol}>
            <Text style={styles.eyebrow}>CONCERNS</Text>
            {profile.concerns.length > 0 ? (
              <View style={styles.concernsWrap}>
                {profile.concerns.map((concern) => (
                  <View key={concern} style={styles.concernPill}>
                    <Text style={styles.concernPillText}>
                      {SKIN_CONCERN_LABELS[concern]}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.emptyConcerns}>No active trigger filters</Text>
            )}
          </View>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() =>
              navigation.navigate('OnboardingConcerns', { mode: 'edit' })
            }
            style={styles.editPill}
          >
            <Text style={styles.editPillText}>Edit</Text>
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
              <Text style={styles.proTitle}>PoreCheck Pro</Text>
            </View>
            <Text style={styles.proSubtitle}>{proSubtitle}</Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Paywall', { mode: 'manage' })}
            style={styles.manageBtn}
          >
            <Text style={styles.manageBtnText}>
              {isPro ? 'Manage' : 'Upgrade'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Settings List Card */}
        <View style={styles.settingsCard}>
          <SettingsRow
            icon="sparkles-outline"
            label="AI Vision Scanner"
            subtitle={
              geminiApiKey
                ? 'Gemini AI Vision + Web Search active'
                : 'On-device OCR + Open Beauty Facts'
            }
            onPress={handleOpenAiModal}
          />
          <View style={styles.rowDivider} />
          <SettingsRow
            icon="refresh-outline"
            label="Restore purchases"
            onPress={handleRestore}
          />
          <View style={styles.rowDivider} />
          <SettingsRow
            icon="star-outline"
            label="Rate the app"
            onPress={() => {
              setRatingSubmitted(false);
              setRateModalVisible(true);
            }}
          />
          <View style={styles.rowDivider} />
          <SettingsRow
            icon="shield-checkmark-outline"
            label="Privacy and Terms"
            onPress={() =>
              setInfoModal({
                title: 'Privacy and Terms',
                body: 'PoreCheck stores your skin profile, shelf history, and optional API key locally on your device. Camera images are processed for ingredient reading and product lookup only.',
              })
            }
          />
          <View style={styles.rowDivider} />
          <SettingsRow
            icon="warning-outline"
            label="Medical disclaimer"
            onPress={() =>
              setInfoModal({
                title: 'Medical Disclaimer',
                body: 'PoreCheck provides cosmetic INCI reference scores for educational purposes only. It is not medical advice, diagnosis, or treatment. Always consult a qualified dermatologist for persistent skin conditions.',
              })
            }
          />
          <View style={styles.rowDivider} />
          <SettingsRow
            icon="play-circle-outline"
            label="Replay onboarding"
            onPress={handleReplayOnboarding}
          />
        </View>

        <Text style={styles.versionFooter}>
          PoreCheck v1.0 • No account needed
        </Text>
      </ScrollView>

      {/* AI Vision Scanner Settings Modal */}
      <Modal
        visible={aiModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAiModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setAiModalVisible(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <Text style={styles.modalTitle}>AI Vision Scanner</Text>
            <Text style={styles.modalBody}>
              By default, PoreCheck uses instant on-device OCR (ML Kit / Vision)
              plus Open Beauty Facts to read ingredients and identify products
              by brand or ingredient fingerprint.
            </Text>
            <Text style={styles.modalBody}>
              Optionally add a free Google Gemini API key to recognize unmarked
              bottle designs using AI Vision + Google Search. Stored strictly on
              your device.
            </Text>

            <TextInput
              value={draftApiKey}
              onChangeText={setDraftApiKey}
              placeholder="Paste Gemini API key (optional)"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              style={styles.apiInput}
            />

            <View style={styles.modalActionsRow}>
              {geminiApiKey.length > 0 && (
                <TouchableOpacity
                  style={styles.modalSecondaryBtn}
                  onPress={() => {
                    setGeminiApiKey('');
                    setDraftApiKey('');
                    setAiModalVisible(false);
                  }}
                >
                  <Text style={styles.modalSecondaryBtnText}>Clear</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.modalBtn, styles.flex]}
                onPress={handleSaveApiKey}
              >
                <Text style={styles.modalBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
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
              <Text style={styles.modalBtnText}>Close</Text>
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
            <Text style={styles.modalTitle}>Enjoying PoreCheck?</Text>
            {ratingSubmitted ? (
              <Text style={styles.modalBody}>
                Thank you for rating PoreCheck {rating}/5! Your feedback helps
                us grow our clinical INCI dictionary.
              </Text>
            ) : (
              <>
                <Text style={styles.modalBody}>
                  Tap a star to leave a quick rating for this preview build.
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
                {ratingSubmitted ? 'Done' : 'Submit Rating'}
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
  subtitle?: string;
  onPress: () => void;
}> = ({ icon, label, subtitle, onPress }) => (
  <TouchableOpacity
    activeOpacity={0.78}
    onPress={onPress}
    style={styles.settingsRow}
  >
    <Ionicons name={icon} size={18} color={COLORS.textSecondary} />
    <View style={styles.settingsTextCol}>
      <Text style={styles.settingsLabel}>{label}</Text>
      {subtitle ? (
        <Text style={styles.settingsSubtitle}>{subtitle}</Text>
      ) : null}
    </View>
    <Ionicons name="chevron-forward" size={17} color={COLORS.textMuted} />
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
  settingsSubtitle: {
    fontSize: 11.5,
    color: COLORS.emeraldText,
    fontWeight: '600',
    marginTop: 2,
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
  apiInput: {
    backgroundColor: COLORS.cardTint,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  modalSecondaryBtn: {
    backgroundColor: COLORS.coralSoft,
    borderRadius: RADIUS.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSecondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.coralText,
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
