import React from 'react';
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
import { irritationLabel, useI18n } from '../i18n';
import { useLocalizedIngredient } from '../i18n/ingredientTranslation';
import { COLORS, RADIUS, SERIF_FONT, SPACING } from '../theme/theme';
import type { AnalyzedIngredient } from '../types/inci';

interface IngredientDetailModalProps {
  ingredient: AnalyzedIngredient | null;
  visible: boolean;
  onClose: () => void;
}

export const IngredientDetailModal: React.FC<IngredientDetailModalProps> = ({
  ingredient,
  visible,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { record, translating } = useLocalizedIngredient(
    visible ? ingredient?.record ?? null : null
  );

  const isDanger =
    ingredient?.status === 'pore_clogger' || ingredient?.status === 'irritant';
  const isWarning = ingredient?.status === 'fungal_trigger';
  const isNeutral = ingredient?.status === 'neutral';

  const scorePillBg = isDanger
    ? COLORS.coralSoft
    : isWarning
      ? COLORS.amberSoft
      : isNeutral
        ? COLORS.neutralSoft
        : COLORS.safeSoft;
  const scorePillBorder = isDanger
    ? COLORS.coralBorder
    : isWarning
      ? COLORS.amberBorder
      : isNeutral
        ? COLORS.neutralBorder
        : COLORS.safeBorder;
  const scorePillText = isDanger
    ? COLORS.coralText
    : isWarning
      ? COLORS.amberText
      : isNeutral
        ? COLORS.neutralText
        : COLORS.emeraldText;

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

          {ingredient && (
            <>
              <View style={styles.headerRow}>
                <View style={styles.headerTitleWrap}>
                  <Text style={styles.eyebrow}>{t('ingredient.eyebrow')}</Text>
                  <Text style={styles.title} numberOfLines={2}>
                    {ingredient.displayName}
                  </Text>
                </View>

                <View style={styles.headerActions}>
                  <View
                    style={[
                      styles.scorePill,
                      {
                        backgroundColor: scorePillBg,
                        borderColor: scorePillBorder,
                      },
                    ]}
                  >
                    <Text style={[styles.scorePillText, { color: scorePillText }]}>
                      {record ? `${record.safetyScore}/100` : t('ingredient.pending')}
                    </Text>
                  </View>
                  <TouchableOpacity
                    accessibilityLabel={t('ingredient.closeLabel')}
                    onPress={onClose}
                    style={styles.closeBtn}
                    hitSlop={8}
                  >
                    <Ionicons name="close" size={20} color={COLORS.textPrimary} />
                  </TouchableOpacity>
                </View>
              </View>

              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
              >
                {record ? (
                  <>
                    <Text style={styles.subtitle}>
                      {record.category} •{' '}
                      {t('metric.comedogenicOutOf5', {
                        rating: record.comedogenicRating,
                      })}
                      {translating ? ` • ${t('ingredient.translating')}` : ''}
                    </Text>

                    <View style={styles.metricsRow}>
                      <View style={styles.metricBox}>
                        <Text style={styles.metricLabel}>
                          {t('metric.comedogenic')}
                        </Text>
                        <Text
                          style={[
                            styles.metricValue,
                            record.comedogenicRating >= 3 && {
                              color: COLORS.coralText,
                            },
                          ]}
                        >
                          {record.comedogenicRating}/5{' '}
                          {record.comedogenicRating === 0
                            ? t('metric.nonClogging')
                            : record.comedogenicRating <= 2
                              ? t('metric.lowRisk')
                              : t('metric.clogger')}
                        </Text>
                      </View>

                      <View style={styles.metricBox}>
                        <Text style={styles.metricLabel}>
                          {t('metric.fungalAcne')}
                        </Text>
                        <Text
                          style={[
                            styles.metricValue,
                            record.fungalAcneTrigger
                              ? { color: COLORS.amberText }
                              : { color: COLORS.emeraldText },
                          ]}
                        >
                          {record.fungalAcneTrigger
                            ? t('metric.potentialTrigger')
                            : t('metric.fungalSafe')}
                        </Text>
                      </View>

                      <View style={styles.metricBox}>
                        <Text style={styles.metricLabel}>
                          {t('metric.irritation')}
                        </Text>
                        <Text
                          style={[
                            styles.metricValue,
                            (record.irritationRisk === 'High' ||
                              record.irritationRisk === 'Moderate') && {
                              color: COLORS.coralText,
                            },
                          ]}
                        >
                          {t('metric.riskLevel', {
                            risk: irritationLabel(t, record.irritationRisk),
                          })}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.verdictCard}>
                      <Text style={styles.verdictEyebrow}>
                        {t('metric.quickVerdict')}
                      </Text>
                      <Text style={styles.verdictText}>{record.quickVerdict}</Text>
                    </View>

                    {record.bestFor.length > 0 && (
                      <View style={styles.infoCard}>
                        <View style={styles.cardHeaderRow}>
                          <Ionicons
                            name="checkmark"
                            size={15}
                            color={COLORS.emerald}
                          />
                          <Text style={styles.cardHeaderSafe}>
                            {t('metric.bestFor')}
                          </Text>
                        </View>
                        <View style={styles.chipsWrap}>
                          {record.bestFor.map((item) => (
                            <View key={item} style={styles.bestForChip}>
                              <Text style={styles.bestForChipText}>{item}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}

                    {record.watchOutIf.length > 0 && (
                      <View style={styles.infoCard}>
                        <View style={styles.cardHeaderRow}>
                          <Ionicons
                            name="alert-circle-outline"
                            size={15}
                            color={COLORS.coral}
                          />
                          <Text style={styles.cardHeaderWarn}>
                            {t('metric.watchOutIf')}
                          </Text>
                        </View>
                        <View style={styles.bulletList}>
                          {record.watchOutIf.map((item) => (
                            <View key={item} style={styles.bulletRow}>
                              <View style={styles.warnDot} />
                              <Text style={styles.warnText}>{item}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}

                    {record.keyBenefits.length > 0 && (
                      <View style={styles.infoCard}>
                        <View style={styles.cardHeaderRow}>
                          <Ionicons
                            name="sparkles-outline"
                            size={14}
                            color={COLORS.textSecondary}
                          />
                          <Text style={styles.cardHeaderNeutral}>
                            {t('metric.keyBenefits')}
                          </Text>
                        </View>
                        <View style={styles.bulletList}>
                          {record.keyBenefits.map((item) => (
                            <View key={item} style={styles.bulletRow}>
                              <View style={styles.benefitDot} />
                              <Text style={styles.benefitText}>{item}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}
                  </>
                ) : (
                  <View style={styles.unlistedCard}>
                    <View style={styles.unlistedIconCircle}>
                      <Ionicons
                        name="information-circle-outline"
                        size={28}
                        color={COLORS.neutralText}
                      />
                    </View>
                    <Text style={styles.unlistedTitle}>
                      {t('ingredient.unavailableTitle')}
                    </Text>
                    <Text style={styles.unlistedBody}>
                      {t('ingredient.unavailableBody', {
                        name: ingredient.displayName,
                      })}
                    </Text>
                  </View>
                )}
              </ScrollView>

              <TouchableOpacity
                activeOpacity={0.88}
                style={styles.doneBtn}
                onPress={onClose}
              >
                <Text style={styles.doneBtnText}>{t('common.done')}</Text>
              </TouchableOpacity>
            </>
          )}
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
    maxHeight: '86%',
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
    gap: SPACING.md,
    marginBottom: SPACING.xs,
  },
  headerTitleWrap: {
    flex: 1,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: COLORS.emeraldText,
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontFamily: SERIF_FONT,
    lineHeight: 27,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  scorePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  scorePillText: {
    fontSize: 12,
    fontWeight: '700',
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
    marginTop: SPACING.xs,
  },
  scrollContent: {
    paddingBottom: SPACING.lg,
    gap: SPACING.md,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: COLORS.textMuted,
    marginBottom: 5,
    textAlign: 'center',
  },
  metricValue: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
    lineHeight: 16,
  },
  verdictCard: {
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
  },
  verdictEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: COLORS.emeraldGlow,
    marginBottom: 6,
  },
  verdictText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textOnDark,
    lineHeight: 21,
  },
  infoCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: SPACING.lg,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: SPACING.sm,
  },
  cardHeaderSafe: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.emeraldText,
  },
  cardHeaderWarn: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.coralText,
  },
  cardHeaderNeutral: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.textSecondary,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  bestForChip: {
    backgroundColor: COLORS.safeSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  bestForChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.emeraldText,
  },
  bulletList: {
    gap: 7,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  warnDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.coral,
  },
  warnText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.coralText,
    lineHeight: 19,
  },
  benefitDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.emerald,
  },
  benefitText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  unlistedCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: SPACING.xl,
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  unlistedIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.neutralSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  unlistedTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  unlistedBody: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 20,
    textAlign: 'center',
  },
  doneBtn: {
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.lg,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xs,
  },
  doneBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
});
