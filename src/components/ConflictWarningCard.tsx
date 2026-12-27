import React from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../i18n';
import { COLORS, RADIUS, SHADOW, SPACING } from '../theme/theme';
import type { RoutineSlot } from '../types/inci';
import type { IngredientConflict } from '../utils/conflictEngine';

interface ConflictWarningCardProps {
  conflicts: IngredientConflict[];
  isPro: boolean;
  context: 'shelf' | 'routine';
  onUnlockPress: () => void;
}

function getSlotLabel(
  t: ReturnType<typeof useI18n>['t'],
  slot?: RoutineSlot
): string {
  if (slot === 'morning') return t('routine.morning');
  if (slot === 'noon') return t('routine.noon');
  return t('routine.evening');
}

export const ConflictWarningCard: React.FC<ConflictWarningCardProps> = ({
  conflicts,
  isPro,
  context,
  onUnlockPress,
}) => {
  const { t } = useI18n();

  if (conflicts.length === 0) return null;

  const countLabel =
    conflicts.length === 1
      ? t('conflicts.countOne', { count: conflicts.length })
      : t('conflicts.countMany', { count: conflicts.length });

  const headerTitle =
    context === 'routine'
      ? t('conflicts.routineCardTitle')
      : t('conflicts.cardTitle');

  if (!isPro) {
    return (
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onUnlockPress}
        accessibilityRole="button"
        accessibilityLabel={t('conflicts.unlockCta')}
        style={styles.cardLocked}
      >
        <View style={styles.headerRow}>
          <View style={styles.titleRow}>
            <View style={styles.warnIconWrap}>
              <Ionicons name="warning" size={16} color={COLORS.coralText} />
            </View>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {headerTitle}
            </Text>
          </View>
          <View style={styles.headerBadges}>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{countLabel}</Text>
            </View>
            <View style={styles.proPill}>
              <Ionicons name="lock-closed" size={10} color={COLORS.emeraldGlow} />
              <Text style={styles.proPillText}>PRO</Text>
            </View>
          </View>
        </View>

        <View style={styles.blurShell}>
          <View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              styles.blurPreviewContent,
              Platform.OS === 'web'
                ? ({ filter: 'blur(7px)', userSelect: 'none' } as object)
                : null,
            ]}
          >
            <View style={styles.fakeRow}>
              <Text
                style={[
                  styles.fakeTitle,
                  Platform.OS !== 'web' && styles.ghostText,
                ]}
              >
                {t('conflicts.shelfPairMessage', {
                  productA: '••••••••',
                  ingredientA: '•••••••',
                  productB: '••••••••',
                  ingredientB: '•••••••',
                })}
              </Text>
              <Text
                style={[
                  styles.fakeTip,
                  Platform.OS !== 'web' && styles.ghostTextMuted,
                ]}
              >
                ••••• ••••• ••••••• •••••• ••••• ••••••• ••••••
              </Text>
            </View>
            <View style={styles.fakeDivider} />
            <Text
              style={[
                styles.fakeTip,
                Platform.OS !== 'web' && styles.ghostTextMuted,
              ]}
            >
              •••••••• •••••• ••••• ••••••••• •••••• •••••••
            </Text>
          </View>

          {Platform.OS !== 'web' && (
            <BlurView
              intensity={70}
              tint="light"
              blurMethod="dimezisBlurView"
              style={styles.blurOverlay}
            />
          )}
          <View style={styles.blurScrim} pointerEvents="none" />

          <View style={styles.lockCenter}>
            <View style={styles.lockIconCircle}>
              <Ionicons
                name="lock-closed"
                size={18}
                color={COLORS.emeraldGlow}
              />
            </View>
            <Text style={styles.lockedHint}>{t('conflicts.lockedSubtitle')}</Text>
            <View style={styles.unlockBtn}>
              <Ionicons
                name="sparkles"
                size={13}
                color={COLORS.textOnDark}
              />
              <Text style={styles.unlockBtnText}>
                {t('conflicts.unlockCta')}
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <View style={styles.warnIconWrap}>
            <Ionicons name="warning" size={16} color={COLORS.coralText} />
          </View>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {headerTitle}
          </Text>
        </View>
        <View style={styles.countBadge}>
          <Text style={styles.countBadgeText}>{countLabel}</Text>
        </View>
      </View>

      <View style={styles.itemsList}>
        {conflicts.map((conflict, idx) => {
          const isHigh = conflict.severity === 'high';
          const message =
            conflict.slot
              ? t('conflicts.routinePairMessage', {
                  slot: getSlotLabel(t, conflict.slot),
                  productA: conflict.productAName,
                  ingredientA: conflict.ingredientA,
                  productB: conflict.productBName,
                  ingredientB: conflict.ingredientB,
                })
              : t('conflicts.shelfPairMessage', {
                  productA: conflict.productAName,
                  ingredientA: conflict.ingredientA,
                  productB: conflict.productBName,
                  ingredientB: conflict.ingredientB,
                });

          return (
            <View
              key={conflict.id}
              style={[
                styles.conflictItem,
                idx > 0 && styles.conflictItemDivider,
              ]}
            >
              <View style={styles.itemMetaRow}>
                {conflict.slot ? (
                  <View style={styles.slotPill}>
                    <Ionicons
                      name={
                        conflict.slot === 'morning'
                          ? 'sunny-outline'
                          : conflict.slot === 'noon'
                            ? 'partly-sunny-outline'
                            : 'moon-outline'
                      }
                      size={11}
                      color={COLORS.forestCard}
                    />
                    <Text style={styles.slotPillText}>
                      {getSlotLabel(t, conflict.slot)}
                    </Text>
                  </View>
                ) : null}
                <View
                  style={[
                    styles.severityPill,
                    isHigh ? styles.severityHigh : styles.severityMedium,
                  ]}
                >
                  <Text
                    style={[
                      styles.severityText,
                      isHigh
                        ? styles.severityTextHigh
                        : styles.severityTextMedium,
                    ]}
                  >
                    {isHigh
                      ? t('conflicts.severityHigh')
                      : t('conflicts.severityMedium')}
                  </Text>
                </View>
              </View>

              <Text style={styles.conflictMessage}>{message}</Text>
              <View style={styles.tipBox}>
                <Ionicons
                  name="information-circle-outline"
                  size={14}
                  color={COLORS.amberText}
                />
                <Text style={styles.tipText}>{t(conflict.tipKey)}</Text>
              </View>
            </View>
          );
        })}
      </View>

      <Text style={styles.disclaimerText}>{t('conflicts.disclaimer')}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFBF7',
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
    padding: SPACING.lg,
    gap: SPACING.md,
    marginBottom: SPACING.md,
    ...SHADOW,
  },
  cardLocked: {
    backgroundColor: '#FFFBF7',
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
    padding: SPACING.lg,
    gap: SPACING.sm,
    marginBottom: SPACING.md,
    ...SHADOW,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  titleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  warnIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.coralText,
  },
  headerBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countBadge: {
    backgroundColor: COLORS.coralSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.coralText,
  },
  proPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  proPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: COLORS.textOnDark,
  },
  itemsList: {
    gap: SPACING.md,
  },
  conflictItem: {
    gap: 6,
  },
  conflictItemDivider: {
    borderTopWidth: 1,
    borderTopColor: '#F3D8D0',
    paddingTop: SPACING.md,
  },
  itemMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  slotPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.neutralSoft,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  slotPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.forestCard,
  },
  severityPill: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  severityHigh: {
    backgroundColor: COLORS.coralSoft,
  },
  severityMedium: {
    backgroundColor: COLORS.amberSoft,
  },
  severityText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  severityTextHigh: {
    color: COLORS.coralText,
  },
  severityTextMedium: {
    color: COLORS.amberText,
  },
  conflictMessage: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: RADIUS.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
    color: COLORS.amberText,
  },
  disclaimerText: {
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  blurShell: {
    position: 'relative',
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    minHeight: 146,
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: '#F3D8D0',
  },
  blurPreviewContent: {
    padding: SPACING.md,
    gap: 10,
  },
  fakeRow: {
    gap: 6,
  },
  fakeTitle: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  fakeTip: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },
  fakeDivider: {
    height: 1,
    backgroundColor: COLORS.borderSubtle,
  },
  ghostText: {
    color: 'transparent',
    textShadowColor: 'rgba(184, 59, 30, 0.55)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  ghostTextMuted: {
    color: 'transparent',
    textShadowColor: 'rgba(82, 100, 92, 0.45)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 9,
  },
  blurOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  blurScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(255, 251, 247, 0.55)',
  },
  lockCenter: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    gap: 6,
  },
  lockIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.forestCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedHint: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  unlockBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: 2,
  },
  unlockBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textOnDark,
  },
});
