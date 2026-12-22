import React, { useMemo, useState } from 'react';
import {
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
import { INGREDIENT_DATABASE } from '../data/ingredients';
import { COLORS, RADIUS, SERIF_FONT, SHADOW, SPACING } from '../theme/theme';
import type { IngredientRecord } from '../types/inci';

const FEATURED_IDS = ['dimethicone', 'isopropyl-myristate', 'niacinamide'];

export const SearchScreen: React.FC = () => {
  const [query, setQuery] = useState('dimethicone');
  const [selectedId, setSelectedId] = useState<string>('dimethicone');

  const trimmed = query.trim().toLowerCase();

  const matches = useMemo<IngredientRecord[]>(() => {
    if (!trimmed) {
      const featured = FEATURED_IDS.map((id) =>
        INGREDIENT_DATABASE.find((item) => item.id === id)
      ).filter((item): item is IngredientRecord => Boolean(item));
      const rest = INGREDIENT_DATABASE.filter(
        (item) => !FEATURED_IDS.includes(item.id)
      ).slice(0, 12);
      return [...featured, ...rest];
    }

    return INGREDIENT_DATABASE.filter(
      (item) =>
        item.inciName.toLowerCase().includes(trimmed) ||
        item.category.toLowerCase().includes(trimmed) ||
        item.aliases.some((alias) => alias.toLowerCase().includes(trimmed))
    );
  }, [trimmed]);

  const activeRecord = useMemo<IngredientRecord | null>(() => {
    const inMatches = matches.find((item) => item.id === selectedId);
    if (inMatches) return inMatches;
    return matches[0] ?? null;
  }, [matches, selectedId]);

  const handleSelectChip = (record: IngredientRecord) => {
    setSelectedId(record.id);
  };

  const scoreTone =
    !activeRecord
      ? 'safe'
      : activeRecord.safetyScore < 45
        ? 'danger'
        : activeRecord.safetyScore < 70
          ? 'warning'
          : 'safe';

  const scoreColors =
    scoreTone === 'danger'
      ? {
          bg: COLORS.coralSoft,
          border: COLORS.coralBorder,
          text: COLORS.coralText,
        }
      : scoreTone === 'warning'
        ? {
            bg: COLORS.amberSoft,
            border: COLORS.amberBorder,
            text: COLORS.amberText,
          }
        : {
            bg: COLORS.safeSoft,
            border: COLORS.safeBorder,
            text: COLORS.emeraldText,
          };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.headline}>Ingredient Search</Text>

        {/* Search Input Pill */}
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} />
          <TextInput
            value={query}
            onChangeText={(text) => setQuery(text)}
            placeholder="Search INCI (e.g. dimethicone, retinol)..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity
              accessibilityLabel="Clear search"
              onPress={() => setQuery('')}
              hitSlop={8}
              style={styles.clearBtn}
            >
              <Ionicons name="close" size={16} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Quick / Matching Chips */}
        {matches.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}
          >
            {matches.map((item) => {
              const active = activeRecord?.id === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.85}
                  onPress={() => handleSelectChip(item)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {item.inciName}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Active Ingredient Clinical Detail Card */}
        {activeRecord ? (
          <View style={styles.detailsWrap}>
            <View style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <View style={styles.summaryTitleCol}>
                  <Text style={styles.inciTitle}>{activeRecord.inciName}</Text>
                  <Text style={styles.inciSubtitle}>
                    {activeRecord.category} • {activeRecord.comedogenicRating}/5
                    Comedogenic
                  </Text>
                </View>

                <View
                  style={[
                    styles.scorePill,
                    {
                      backgroundColor: scoreColors.bg,
                      borderColor: scoreColors.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.scorePillText, { color: scoreColors.text }]}
                  >
                    {activeRecord.safetyScore}/100
                  </Text>
                </View>
              </View>

              <View style={styles.metricsRow}>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>COMEDOGENIC</Text>
                  <Text
                    style={[
                      styles.metricValue,
                      activeRecord.comedogenicRating >= 3 && {
                        color: COLORS.coralText,
                      },
                    ]}
                  >
                    {activeRecord.comedogenicRating}/5{' '}
                    {activeRecord.comedogenicRating === 0
                      ? 'Non-clogging'
                      : activeRecord.comedogenicRating <= 2
                        ? 'Low risk'
                        : 'Clogger'}
                  </Text>
                </View>

                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>FUNGAL ACNE</Text>
                  <Text
                    style={[
                      styles.metricValue,
                      activeRecord.fungalAcneTrigger
                        ? { color: COLORS.amberText }
                        : { color: COLORS.emeraldText },
                    ]}
                  >
                    {activeRecord.fungalAcneTrigger
                      ? 'Potential Trigger'
                      : 'Fungal Acne Safe'}
                  </Text>
                </View>

                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>IRRITATION</Text>
                  <Text
                    style={[
                      styles.metricValue,
                      (activeRecord.irritationRisk === 'High' ||
                        activeRecord.irritationRisk === 'Moderate') && {
                        color: COLORS.coralText,
                      },
                    ]}
                  >
                    {activeRecord.irritationRisk} Risk
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.verdictCard}>
              <Text style={styles.verdictEyebrow}>QUICK VERDICT (TL;DR)</Text>
              <Text style={styles.verdictText}>
                {activeRecord.quickVerdict}
              </Text>
            </View>

            {activeRecord.bestFor.length > 0 && (
              <View style={styles.infoCard}>
                <View style={styles.infoHeaderRow}>
                  <Ionicons name="checkmark" size={16} color={COLORS.emerald} />
                  <Text style={styles.infoHeaderSafe}>BEST FOR</Text>
                </View>
                <View style={styles.tagsWrap}>
                  {activeRecord.bestFor.map((tag) => (
                    <View key={tag} style={styles.bestForTag}>
                      <Text style={styles.bestForTagText}>{tag}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {activeRecord.watchOutIf.length > 0 && (
              <View style={styles.infoCard}>
                <View style={styles.infoHeaderRow}>
                  <Ionicons
                    name="alert-outline"
                    size={16}
                    color={COLORS.coral}
                  />
                  <Text style={styles.infoHeaderWarn}>WATCH OUT IF</Text>
                </View>
                <View style={styles.bullets}>
                  {activeRecord.watchOutIf.map((point) => (
                    <Text key={point} style={styles.warnLine}>
                      {point}
                    </Text>
                  ))}
                </View>
              </View>
            )}

            {activeRecord.keyBenefits.length > 0 && (
              <View style={styles.infoCard}>
                <View style={styles.infoHeaderRow}>
                  <Ionicons
                    name="sparkles-outline"
                    size={15}
                    color={COLORS.textSecondary}
                  />
                  <Text style={styles.infoHeaderNeutral}>KEY BENEFITS</Text>
                </View>
                <View style={styles.bullets}>
                  {activeRecord.keyBenefits.map((benefit) => (
                    <View key={benefit} style={styles.benefitRow}>
                      <View style={styles.benefitDot} />
                      <Text style={styles.benefitText}>{benefit}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons
              name="search-outline"
              size={30}
              color={COLORS.textMuted}
            />
            <Text style={styles.emptyTitle}>No matching ingredients</Text>
            <Text style={styles.emptyBody}>
              Try searching for a common INCI name like “niacinamide”,
              “isopropyl myristate”, “salicylic acid”, or “squalane”.
            </Text>
            <TouchableOpacity
              style={styles.resetBtn}
              onPress={() => setQuery('')}
            >
              <Text style={styles.resetBtnText}>
                Browse all {INGREDIENT_DATABASE.length} ingredients
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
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
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xxl,
  },
  headline: {
    fontSize: 30,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontFamily: SERIF_FONT,
    marginBottom: SPACING.md,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    marginBottom: SPACING.md,
    ...SHADOW,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.neutralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsScroll: {
    gap: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  chip: {
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipActive: {
    backgroundColor: COLORS.forestCard,
    borderColor: COLORS.forestCard,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.textOnDark,
  },
  detailsWrap: {
    gap: SPACING.md,
  },
  summaryCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: SPACING.lg,
    ...SHADOW,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  summaryTitleCol: {
    flex: 1,
  },
  inciTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 3,
  },
  inciSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  scorePill: {
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  scorePillText: {
    fontSize: 13,
    fontWeight: '800',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.cardTint,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: COLORS.textMuted,
    marginBottom: 4,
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
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
  },
  verdictEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: COLORS.emeraldGlow,
    marginBottom: 6,
  },
  verdictText: {
    fontSize: 14.5,
    fontWeight: '600',
    lineHeight: 22,
    color: COLORS.textOnDark,
  },
  infoCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: SPACING.lg,
  },
  infoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: SPACING.sm,
  },
  infoHeaderSafe: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: COLORS.emeraldText,
  },
  infoHeaderWarn: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: COLORS.coralText,
  },
  infoHeaderNeutral: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: COLORS.textSecondary,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  bestForTag: {
    backgroundColor: COLORS.safeSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  bestForTagText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  bullets: {
    gap: 8,
  },
  warnLine: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.coralText,
    lineHeight: 19,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  benefitDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.emerald,
  },
  benefitText: {
    flex: 1,
    fontSize: 13.5,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  emptyCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  emptyBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  resetBtn: {
    marginTop: SPACING.sm,
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  resetBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
});
