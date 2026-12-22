import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  concernDescription,
  concernLabel,
  concernTag,
  skinTypeLabel,
  skinTypeSubtitle,
  useI18n,
} from '../i18n';
import { COLORS, RADIUS, SERIF_FONT, SPACING } from '../theme/theme';
import {
  SKIN_CONCERN_OPTIONS,
  SKIN_TYPE_OPTIONS,
  type SkinConcern,
  type SkinProfile,
  type SkinType,
} from '../types/inci';

interface SkinProfileModalProps {
  visible: boolean;
  profile: SkinProfile;
  onApply: (next: SkinProfile) => void;
  onClose: () => void;
}

export const SkinProfileModal: React.FC<SkinProfileModalProps> = ({
  visible,
  profile,
  onApply,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const [draftType, setDraftType] = useState<SkinType>(profile.skinType);
  const [draftConcerns, setDraftConcerns] = useState<SkinConcern[]>(
    profile.concerns
  );

  useEffect(() => {
    if (visible) {
      setDraftType(profile.skinType);
      setDraftConcerns(profile.concerns);
    }
  }, [visible, profile]);

  const toggleConcern = (concern: SkinConcern) => {
    setDraftConcerns((prev) =>
      prev.includes(concern)
        ? prev.filter((item) => item !== concern)
        : [...prev, concern]
    );
  };

  const handleApply = () => {
    onApply({
      skinType: draftType,
      concerns: draftConcerns,
    });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdropPress} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, SPACING.lg) },
          ]}
        >
          <View style={styles.handle} />

          <View style={styles.headerRow}>
            <View style={styles.headerTextWrap}>
              <Text style={styles.eyebrow}>{t('skinModal.eyebrow')}</Text>
              <Text style={styles.title}>{t('skinModal.title')}</Text>
            </View>
            <TouchableOpacity
              accessibilityLabel={t('skinModal.closeLabel')}
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={8}
            >
              <Ionicons name="close" size={20} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.sectionLabel}>{t('skinModal.sectionType')}</Text>
            <View style={styles.grid}>
              {SKIN_TYPE_OPTIONS.map((option) => {
                const selected = draftType === option.key;
                return (
                  <TouchableOpacity
                    key={option.key}
                    activeOpacity={0.84}
                    onPress={() => setDraftType(option.key)}
                    style={[
                      styles.typeCard,
                      selected && styles.typeCardSelected,
                    ]}
                  >
                    <View style={styles.typeTopRow}>
                      <Text
                        style={[
                          styles.typeTitle,
                          selected && styles.typeTitleSelected,
                        ]}
                      >
                        {skinTypeLabel(t, option.key)}
                      </Text>
                      <View
                        style={[
                          styles.radioOuter,
                          selected && styles.radioOuterSelected,
                        ]}
                      >
                        {selected && (
                          <Ionicons
                            name="checkmark"
                            size={12}
                            color={COLORS.textOnDark}
                          />
                        )}
                      </View>
                    </View>
                    <Text style={styles.typeSubtitle}>
                      {skinTypeSubtitle(t, option.key)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionLabel}>
                {t('skinModal.sectionConcerns')}
              </Text>
              <View style={styles.countPill}>
                <Ionicons
                  name="sparkles-outline"
                  size={12}
                  color={COLORS.emeraldText}
                />
                <Text style={styles.countPillText}>
                  {t('skinModal.activeCount', { count: draftConcerns.length })}
                </Text>
              </View>
            </View>

            <View style={styles.concernList}>
              {SKIN_CONCERN_OPTIONS.map((option) => {
                const active = draftConcerns.includes(option.key);
                return (
                  <TouchableOpacity
                    key={option.key}
                    activeOpacity={0.84}
                    onPress={() => toggleConcern(option.key)}
                    style={[
                      styles.concernCard,
                      active && styles.concernCardActive,
                    ]}
                  >
                    <View style={styles.concernTextWrap}>
                      <View style={styles.concernTitleRow}>
                        <Text style={styles.concernTitle}>
                          {concernLabel(t, option.key)}
                        </Text>
                        <View
                          style={[
                            styles.concernTag,
                            active && styles.concernTagActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.concernTagText,
                              active && styles.concernTagTextActive,
                            ]}
                          >
                            {concernTag(t, option.key)}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.concernDesc}>
                        {concernDescription(t, option.key)}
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

          <TouchableOpacity
            activeOpacity={0.88}
            style={styles.applyBtn}
            onPress={handleApply}
          >
            <Text style={styles.applyBtnText}>{t('skinModal.apply')}</Text>
            <Ionicons name="arrow-forward" size={17} color={COLORS.textOnDark} />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: COLORS.backdrop,
    justifyContent: 'flex-end',
  },
  backdropPress: {
    flex: 1,
  },
  sheet: {
    backgroundColor: COLORS.creamBg,
    borderTopLeftRadius: RADIUS.xxl,
    borderTopRightRadius: RADIUS.xxl,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
    maxHeight: '88%',
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.borderLight,
    alignSelf: 'center',
    marginBottom: SPACING.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  headerTextWrap: {
    flex: 1,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: COLORS.emeraldText,
    marginBottom: 3,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontFamily: SERIF_FONT,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    marginBottom: SPACING.md,
  },
  scrollContent: {
    paddingBottom: SPACING.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  countPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.emeraldSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    marginBottom: SPACING.sm,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  typeCard: {
    width: '48.4%',
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    padding: SPACING.md,
  },
  typeCardSelected: {
    borderColor: COLORS.emerald,
    backgroundColor: '#F4FBF7',
  },
  typeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  typeTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  typeTitleSelected: {
    color: COLORS.forestBg,
  },
  typeSubtitle: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    lineHeight: 16,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    backgroundColor: COLORS.emerald,
    borderColor: COLORS.emerald,
  },
  concernList: {
    gap: SPACING.sm,
  },
  concernCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  concernCardActive: {
    borderColor: COLORS.forestCard,
    backgroundColor: '#F4FBF7',
  },
  concernTextWrap: {
    flex: 1,
  },
  concernTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 3,
  },
  concernTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  concernTag: {
    backgroundColor: COLORS.neutralSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  concernTagActive: {
    backgroundColor: COLORS.forestCard,
  },
  concernTagText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  concernTagTextActive: {
    color: COLORS.textOnDark,
  },
  concernDesc: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    backgroundColor: COLORS.emerald,
    borderColor: COLORS.emerald,
  },
  applyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.lg,
    paddingVertical: 15,
  },
  applyBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
});
