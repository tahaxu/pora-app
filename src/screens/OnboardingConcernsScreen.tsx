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
  concernDescription,
  concernLabel,
  concernTag,
  useI18n,
} from '../i18n';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, RADIUS, SERIF_FONT, SHADOW, SPACING } from '../theme/theme';
import { SKIN_CONCERN_OPTIONS, type SkinConcern } from '../types/inci';

type Props = NativeStackScreenProps<RootStackParamList, 'OnboardingConcerns'>;

const CONCERN_ICONS: Record<SkinConcern, keyof typeof Ionicons.glyphMap> = {
  comedones: 'ellipse-outline',
  inflammatory: 'flame-outline',
  fungal: 'grid-outline',
  sensitivity: 'pulse-outline',
};

export const OnboardingConcernsScreen: React.FC<Props> = ({
  navigation,
  route,
}) => {
  const mode = route.params?.mode ?? 'onboarding';
  const { profile, setProfile, isPro, completeOnboarding } = useApp();
  const { t } = useI18n();
  const [selected, setSelected] = useState<SkinConcern[]>(profile.concerns);

  const toggleConcern = (key: SkinConcern) => {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleContinue = () => {
    setProfile({
      ...profile,
      concerns: selected,
    });
    if (mode === 'edit') {
      navigation.goBack();
    } else if (isPro) {
      completeOnboarding();
      navigation.reset({
        index: 0,
        routes: [{ name: 'MainTabs', params: { screen: 'Scan' } }],
      });
    } else {
      navigation.navigate('Paywall', { mode: 'onboarding' });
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
                  ? t('onboarding.concerns.stepEdit')
                  : t('onboarding.concerns.step')}
              </Text>
              <Text style={styles.percentText}>
                {mode === 'edit' ? t('onboarding.concerns.filters') : '100%'}
              </Text>
            </View>
            {mode !== 'edit' && (
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: '100%' }]} />
              </View>
            )}
          </View>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>{t('onboarding.concerns.title')}</Text>
          <Text style={styles.subtitle}>
            {t('onboarding.concerns.subtitle')}
          </Text>

          <View style={styles.optionsList}>
            {SKIN_CONCERN_OPTIONS.map((option) => {
              const active = selected.includes(option.key);
              const iconColor = active
                ? COLORS.emeraldGlow
                : option.key === 'inflammatory' || option.key === 'sensitivity'
                  ? COLORS.coral
                  : COLORS.forestCard;

              return (
                <TouchableOpacity
                  key={option.key}
                  activeOpacity={0.85}
                  onPress={() => toggleConcern(option.key)}
                  style={[
                    styles.optionCard,
                    active && styles.optionCardActive,
                  ]}
                >
                  <View
                    style={[styles.iconTile, active && styles.iconTileActive]}
                  >
                    <Ionicons
                      name={CONCERN_ICONS[option.key]}
                      size={22}
                      color={iconColor}
                    />
                  </View>

                  <View style={styles.optionBody}>
                    <View style={styles.titleRow}>
                      <Text style={styles.optionTitle}>
                        {concernLabel(t, option.key)}
                      </Text>
                      <View
                        style={[styles.tagPill, active && styles.tagPillActive]}
                      >
                        <Text
                          style={[
                            styles.tagText,
                            active && styles.tagTextActive,
                          ]}
                        >
                          {concernTag(t, option.key)}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.optionDesc}>
                      {t('onboarding.concerns.looksLike', {
                        description: concernDescription(t, option.key),
                      })}
                    </Text>
                  </View>

                  <View
                    style={[styles.checkbox, active && styles.checkboxActive]}
                  >
                    {active && (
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
          <View style={styles.counterPill}>
            <Ionicons
              name="sparkles-outline"
              size={14}
              color={COLORS.emeraldText}
            />
            <Text style={styles.counterText}>
              {selected.length === 1
                ? t('onboarding.concerns.activeFilterOne', {
                    count: selected.length,
                  })
                : t('onboarding.concerns.activeFilterMany', {
                    count: selected.length,
                  })}
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.88}
            onPress={handleContinue}
            style={styles.ctaBtn}
          >
            <Text style={styles.ctaText}>
              {mode === 'edit'
                ? t('onboarding.concerns.save')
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
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: SPACING.lg,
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
  optionCardActive: {
    borderColor: COLORS.forestCard,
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
  iconTileActive: {
    backgroundColor: COLORS.forestCard,
    borderColor: COLORS.forestCard,
  },
  optionBody: {
    flex: 1,
    gap: 5,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  optionTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  tagPill: {
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  tagPillActive: {
    backgroundColor: COLORS.forestCard,
  },
  tagText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  tagTextActive: {
    color: COLORS.textOnDark,
  },
  optionDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    backgroundColor: COLORS.emerald,
    borderColor: COLORS.emerald,
  },
  bottomArea: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
    backgroundColor: COLORS.creamBg,
    gap: SPACING.sm,
  },
  counterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  counterText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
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
