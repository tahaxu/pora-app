import React, { useState } from 'react';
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
import { useApp } from '../context/AppContext';
import {
  skinTypeLabel,
  skinTypeSubtitle,
  skinTypeTag,
  useI18n,
} from '../i18n';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, RADIUS, SERIF_FONT, SHADOW, SPACING } from '../theme/theme';
import { SKIN_TYPE_OPTIONS, type SkinType } from '../types/inci';

type Props = NativeStackScreenProps<RootStackParamList, 'OnboardingSkinType'>;

const TYPE_ICONS: Record<SkinType, keyof typeof Ionicons.glyphMap> = {
  oily: 'water-outline',
  combination: 'contrast-outline',
  normal: 'checkmark-circle-outline',
  dry: 'sunny-outline',
};

export const OnboardingSkinTypeScreen: React.FC<Props> = ({
  navigation,
  route,
}) => {
  const mode = route.params?.mode ?? 'onboarding';
  const { profile, setProfile } = useApp();
  const { t } = useI18n();
  const [selected, setSelected] = useState<SkinType>(profile.skinType);

  const handleContinue = () => {
    setProfile({
      ...profile,
      skinType: selected,
    });
    if (mode === 'edit') {
      navigation.goBack();
    } else {
      navigation.navigate('OnboardingConcerns', { mode: 'onboarding' });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.flex}>
        {/* Top Progress Header */}
        <View style={styles.header}>
          <TouchableOpacity
            accessibilityLabel={t('common.back')}
            activeOpacity={0.82}
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
          >
            <Ionicons name="chevron-back" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>

          <View style={styles.progressCol}>
            <View style={styles.progressLabels}>
              <Text style={styles.stepText}>
                {mode === 'edit'
                  ? t('onboarding.skinType.stepEdit')
                  : t('onboarding.skinType.step')}
              </Text>
              <Text style={styles.percentText}>
                {mode === 'edit' ? t('onboarding.skinType.passport') : '50%'}
              </Text>
            </View>
            {mode !== 'edit' && (
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: '50%' }]} />
              </View>
            )}
          </View>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>{t('onboarding.skinType.title')}</Text>

          {/* 2-Hour Wash Test Card */}
          <View style={styles.tipCard}>
            <View style={styles.tipIconCircle}>
              <Ionicons name="time-outline" size={18} color={COLORS.textOnDark} />
            </View>
            <View style={styles.tipTextWrap}>
              <Text style={styles.tipEyebrow}>
                {t('onboarding.skinType.tipEyebrow')}
              </Text>
              <Text style={styles.tipBody}>
                {t('onboarding.skinType.tipBody')}
              </Text>
            </View>
          </View>

          {/* Single-select Options */}
          <View style={styles.optionsList}>
            {SKIN_TYPE_OPTIONS.map((option) => {
              const isSelected = selected === option.key;
              return (
                <TouchableOpacity
                  key={option.key}
                  activeOpacity={0.85}
                  onPress={() => setSelected(option.key)}
                  style={[
                    styles.optionCard,
                    isSelected && styles.optionCardSelected,
                  ]}
                >
                  <View
                    style={[
                      styles.iconTile,
                      isSelected && styles.iconTileSelected,
                    ]}
                  >
                    <Ionicons
                      name={TYPE_ICONS[option.key]}
                      size={22}
                      color={isSelected ? COLORS.emeraldGlow : COLORS.forestCard}
                    />
                  </View>

                  <View style={styles.optionBody}>
                    <View style={styles.optionTitleRow}>
                      <Text style={styles.optionTitle}>
                        {skinTypeLabel(t, option.key)}
                      </Text>
                      {isSelected && (
                        <View style={styles.bestMatchPill}>
                          <Text style={styles.bestMatchText}>
                            {t('onboarding.skinType.bestMatch')}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.optionSubtitle}>
                      {skinTypeSubtitle(t, option.key)}
                    </Text>
                    <View
                      style={[
                        styles.tagPill,
                        isSelected && styles.tagPillSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.tagPillText,
                          isSelected && styles.tagPillTextSelected,
                        ]}
                      >
                        {skinTypeTag(t, option.key)}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[styles.radio, isSelected && styles.radioSelected]}
                  >
                    {isSelected && (
                      <Ionicons
                        name="checkmark"
                        size={14}
                        color={COLORS.textOnDark}
                      />
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        <View style={styles.bottomArea}>
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={handleContinue}
            style={styles.ctaBtn}
          >
            <Text style={styles.ctaText}>
              {mode === 'edit'
                ? t('onboarding.skinType.save')
                : t('common.continue')}
            </Text>
            <Ionicons
              name={mode === 'edit' ? 'checkmark' : 'arrow-forward'}
              size={18}
              color={COLORS.textOnDark}
            />
          </TouchableOpacity>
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
    backgroundColor: COLORS.creamBg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW,
  },
  progressCol: {
    flex: 1,
    gap: 6,
  },
  progressLabels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  percentText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#DDE7E1',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: COLORS.emerald,
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xl,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontFamily: SERIF_FONT,
    marginBottom: SPACING.md,
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.safeBorder,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
  },
  tipIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.forestCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipTextWrap: {
    flex: 1,
  },
  tipEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.emeraldText,
    marginBottom: 2,
  },
  tipBody: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    lineHeight: 18,
  },
  optionsList: {
    gap: SPACING.md,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    padding: SPACING.md,
  },
  optionCardSelected: {
    borderColor: COLORS.emerald,
    backgroundColor: '#F5FBF8',
  },
  iconTile: {
    width: 50,
    height: 50,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.neutralSoft,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconTileSelected: {
    backgroundColor: COLORS.forestCard,
    borderColor: COLORS.forestCard,
  },
  optionBody: {
    flex: 1,
    gap: 3,
  },
  optionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  bestMatchPill: {
    backgroundColor: COLORS.emerald,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  bestMatchText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  optionSubtitle: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  tagPill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.neutralSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
    marginTop: 3,
  },
  tagPillSelected: {
    backgroundColor: COLORS.emeraldSoft,
  },
  tagPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tagPillTextSelected: {
    color: COLORS.emeraldText,
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    backgroundColor: COLORS.emerald,
    borderColor: COLORS.emerald,
  },
  bottomArea: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
    backgroundColor: COLORS.creamBg,
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.xl,
    paddingVertical: 16,
  },
  ctaText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
});
