import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FREE_SEARCH_LIMIT, useApp } from '../context/AppContext';
import { INGREDIENT_DATABASE } from '../data/ingredients';
import { irritationLabel, useI18n } from '../i18n';
import {
  primeIngredientTranslationCache,
  useLocalizedIngredient,
} from '../i18n/ingredientTranslation';
import type { MainTabParamList, RootStackParamList } from '../navigation/types';
import { searchIngredientWithProxy } from '../services/geminiService';
import { COLORS, RADIUS, SERIF_FONT, SHADOW, SPACING } from '../theme/theme';
import type { IngredientRecord } from '../types/inci';
import { normalizeIngredientKey } from '../utils/analyzer';

const FEATURED_IDS = ['dimethicone', 'isopropyl-myristate', 'niacinamide'];

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Search'>,
  NativeStackScreenProps<RootStackParamList>
>;

export const SearchScreen: React.FC<Props> = ({ navigation, route }) => {
  const {
    aiProxyConfigured,
    dynamicIngredients,
    mergeDynamicIngredients,
    isPro,
    freeSearchesRemaining,
    canSearchFreely,
    isSearchUnlocked,
    recordIngredientSearch,
  } = useApp();
  const { t, language, languageName } = useI18n();

  const [query, setQuery] = useState(route.params?.initialQuery ?? '');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const initialQuery = route.params?.initialQuery;
  useEffect(() => {
    if (initialQuery && initialQuery.trim()) {
      setQuery(initialQuery);
    }
  }, [initialQuery]);

  const [isSearchingAi, setIsSearchingAi] = useState(false);
  const [aiResolvedForQuery, setAiResolvedForQuery] = useState<{
    queryKey: string;
    record: IngredientRecord;
  } | null>(null);
  const [aiNotFound, setAiNotFound] = useState<{
    queryKey: string;
    reason: string;
  } | null>(null);
  const [aiError, setAiError] = useState<{
    queryKey: string;
    message: string;
  } | null>(null);

  const requestSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastAutoQueriedRef = useRef<string>('');

  const trimmedRaw = query.trim();
  const trimmed = trimmedRaw.toLowerCase();
  const normalizedQuery = normalizeIngredientKey(trimmedRaw);

  const openSearchPaywall = useCallback(() => {
    navigation.navigate('Paywall', { mode: 'limit', limitSource: 'search' });
  }, [navigation]);

  const selectAndTrackIngredient = useCallback(
    (record: IngredientRecord) => {
      recordIngredientSearch(record.id);
      setSelectedId(record.id);
    },
    [recordIngredientSearch]
  );

  const allKnownIngredients = useMemo<IngredientRecord[]>(() => {
    const seenIds = new Set<string>();
    const seenKeys = new Set<string>();
    const combined: IngredientRecord[] = [];

    const addUnique = (item: IngredientRecord) => {
      const key = normalizeIngredientKey(item.inciName);
      if (seenIds.has(item.id) || (key && seenKeys.has(key))) return;
      seenIds.add(item.id);
      if (key) seenKeys.add(key);
      combined.push(item);
    };

    for (const item of INGREDIENT_DATABASE) addUnique(item);
    for (const item of Object.values(dynamicIngredients)) addUnique(item);

    return combined;
  }, [dynamicIngredients]);

  const matches = useMemo<IngredientRecord[]>(() => {
    if (!trimmed) {
      const featured = FEATURED_IDS.map((id) =>
        allKnownIngredients.find((item) => item.id === id)
      ).filter((item): item is IngredientRecord => Boolean(item));
      const rest = allKnownIngredients
        .filter((item) => !FEATURED_IDS.includes(item.id))
        .slice(0, 12);
      return [...featured, ...rest];
    }

    return allKnownIngredients.filter((item) => {
      const inciLower = item.inciName.toLowerCase();
      const catLower = item.category.toLowerCase();
      const normInci = normalizeIngredientKey(item.inciName);
      return (
        inciLower.includes(trimmed) ||
        catLower.includes(trimmed) ||
        (normalizedQuery.length > 0 && normInci.includes(normalizedQuery)) ||
        item.aliases.some((alias) => {
          const aliasLower = alias.toLowerCase();
          return (
            aliasLower.includes(trimmed) ||
            (normalizedQuery.length > 0 &&
              normalizeIngredientKey(alias).includes(normalizedQuery))
          );
        })
      );
    });
  }, [allKnownIngredients, trimmed, normalizedQuery]);

  const exactLocalMatch = useMemo<IngredientRecord | null>(() => {
    if (!trimmed) return null;
    return (
      allKnownIngredients.find((item) => {
        if (item.inciName.toLowerCase() === trimmed) return true;
        if (
          normalizedQuery.length > 0 &&
          normalizeIngredientKey(item.inciName) === normalizedQuery
        ) {
          return true;
        }
        return item.aliases.some((alias) => {
          if (alias.toLowerCase() === trimmed) return true;
          return (
            normalizedQuery.length > 0 &&
            normalizeIngredientKey(alias) === normalizedQuery
          );
        });
      }) ?? null
    );
  }, [allKnownIngredients, trimmed, normalizedQuery]);

  const hasExactLocalMatch = !trimmed || exactLocalMatch !== null;

  const triggerAiLookup = useCallback(
    async (rawQuery: string) => {
      const cleaned = rawQuery.trim();
      const key = cleaned.toLowerCase();
      if (cleaned.length < 2) return;

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const seq = requestSeqRef.current + 1;
      requestSeqRef.current = seq;
      lastAutoQueriedRef.current = key;

      setIsSearchingAi(true);
      setAiNotFound(null);
      setAiError(null);

      try {
        const res = await searchIngredientWithProxy({
          query: cleaned,
          languageName,
          signal: controller.signal,
        });
        if (requestSeqRef.current !== seq || controller.signal.aborted) return;

        if (!res.ok) {
          if (res.errorKind === 'aborted') return;
          const localizedMsg =
            res.errorKind === 'rate_limited'
              ? t('errors.aiRateLimited')
              : res.errorKind === 'not_configured' || !aiProxyConfigured
                ? t('errors.aiNotConfigured')
                : res.errorKind === 'auth'
                  ? t('errors.aiAuth')
                  : res.errorKind === 'network'
                    ? t('errors.network')
                    : t('errors.aiUnavailable');
          setAiError({ queryKey: key, message: localizedMsg });
          return;
        }

        if (!res.found) {
          setAiResolvedForQuery(null);
          setAiNotFound({
            queryKey: key,
            reason: res.reason || t('search.notFoundBody'),
          });
          return;
        }

        if (language !== 'en') {
          primeIngredientTranslationCache([res.record], language);
        }
        mergeDynamicIngredients([res.record]);
        recordIngredientSearch(res.record.id);
        setAiResolvedForQuery({ queryKey: key, record: res.record });
        setSelectedId(res.record.id);
      } catch {
        if (requestSeqRef.current !== seq || controller.signal.aborted) return;
        setAiError({
          queryKey: key,
          message: t('errors.aiUnavailable'),
        });
      } finally {
        if (requestSeqRef.current === seq) {
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
          }
          setIsSearchingAi(false);
        }
      }
    },
    [
      aiProxyConfigured,
      language,
      languageName,
      mergeDynamicIngredients,
      recordIngredientSearch,
      t,
    ]
  );

  // Abort any in-flight AI search on unmount.
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

  // Clear stale AI states when query changes.
  useEffect(() => {
    if (aiResolvedForQuery && aiResolvedForQuery.queryKey !== trimmed) {
      setAiResolvedForQuery(null);
    }
    if (aiNotFound && aiNotFound.queryKey !== trimmed) {
      setAiNotFound(null);
    }
    if (aiError && aiError.queryKey !== trimmed) {
      setAiError(null);
    }
    if (trimmed !== lastAutoQueriedRef.current) {
      requestSeqRef.current += 1;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setIsSearchingAi(false);
    }
    if (trimmed.length < 3) {
      lastAutoQueriedRef.current = '';
    }
  }, [trimmed, aiResolvedForQuery, aiNotFound, aiError]);

  // Debounced auto-selection when typing pauses on an exact local ingredient name.
  useEffect(() => {
    if (
      trimmed.length < 2 ||
      !exactLocalMatch ||
      selectedId === exactLocalMatch.id
    ) {
      return;
    }

    const timer = setTimeout(() => {
      selectAndTrackIngredient(exactLocalMatch);
    }, 650);

    return () => {
      clearTimeout(timer);
    };
  }, [trimmed, exactLocalMatch, selectedId, selectAndTrackIngredient]);

  // Automatic debounced AI lookup when local search returns 0 matches.
  useEffect(() => {
    if (trimmed.length < 3 || matches.length > 0) return;
    if (lastAutoQueriedRef.current === trimmed) return;

    const timer = setTimeout(() => {
      void triggerAiLookup(trimmedRaw);
    }, 650);

    return () => {
      clearTimeout(timer);
    };
  }, [trimmed, trimmedRaw, matches.length, triggerAiLookup]);

  const rawActiveRecord = useMemo<IngredientRecord | null>(() => {
    if (aiResolvedForQuery && aiResolvedForQuery.queryKey === trimmed) {
      return aiResolvedForQuery.record;
    }
    if (selectedId) {
      return allKnownIngredients.find((item) => item.id === selectedId) ?? null;
    }
    return null;
  }, [aiResolvedForQuery, trimmed, selectedId, allKnownIngredients]);

  const isResultLocked = Boolean(
    rawActiveRecord && !isPro && !isSearchUnlocked(rawActiveRecord.id)
  );

  const { record: localizedRecord, translating: isTranslating } =
    useLocalizedIngredient(isResultLocked ? null : rawActiveRecord);

  const activeRecord = isResultLocked ? rawActiveRecord : localizedRecord;

  const showAskAiChip = trimmedRaw.length >= 2 && !hasExactLocalMatch;
  const activeNotFound =
    aiNotFound && aiNotFound.queryKey === trimmed ? aiNotFound : null;
  const activeError = aiError && aiError.queryKey === trimmed ? aiError : null;

  const handleSelectChip = (record: IngredientRecord) => {
    selectAndTrackIngredient(record);
    if (aiResolvedForQuery && aiResolvedForQuery.record.id !== record.id) {
      setAiResolvedForQuery(null);
    }
  };

  const handleClear = () => {
    requestSeqRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    lastAutoQueriedRef.current = '';
    setQuery('');
    setSelectedId(null);
    setIsSearchingAi(false);
    setAiResolvedForQuery(null);
    setAiNotFound(null);
    setAiError(null);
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
        <Text style={styles.headline}>{t('search.headline')}</Text>

        {/* Free Search Quota Banner */}
        {!isPro && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={openSearchPaywall}
            style={[
              styles.quotaBanner,
              !canSearchFreely && styles.quotaBannerExhausted,
            ]}
          >
            <View style={styles.quotaLeft}>
              <Ionicons
                name={
                  canSearchFreely ? 'sparkles-outline' : 'lock-closed-outline'
                }
                size={15}
                color={canSearchFreely ? COLORS.emeraldText : COLORS.coralText}
              />
              <Text
                style={[
                  styles.quotaText,
                  !canSearchFreely && styles.quotaTextExhausted,
                ]}
                numberOfLines={2}
              >
                {canSearchFreely
                  ? t('search.freeSearchesLeft', {
                      remaining: freeSearchesRemaining,
                      limit: FREE_SEARCH_LIMIT,
                    })
                  : t('search.freeSearchesExhausted', {
                      limit: FREE_SEARCH_LIMIT,
                    })}
              </Text>
            </View>
            <View
              style={[
                styles.quotaUpgradePill,
                !canSearchFreely && styles.quotaUpgradePillUrgent,
              ]}
            >
              <Text style={styles.quotaUpgradeText}>
                {t('scan.upgradePill')}
              </Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Search Input Pill */}
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} />
          <TextInput
            value={query}
            onChangeText={(text) => setQuery(text)}
            placeholder={t('search.placeholder')}
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={() => {
              if (trimmedRaw.length < 2) return;
              if (exactLocalMatch) {
                selectAndTrackIngredient(exactLocalMatch);
              } else if (matches.length === 1) {
                selectAndTrackIngredient(matches[0]);
              } else {
                void triggerAiLookup(trimmedRaw);
              }
            }}
          />
          {query.length > 0 && (
            <TouchableOpacity
              accessibilityLabel={t('search.clearLabel')}
              onPress={handleClear}
              hitSlop={8}
              style={styles.clearBtn}
            >
              <Ionicons name="close" size={16} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
          {trimmedRaw.length >= 2 && (
            <TouchableOpacity
              accessibilityLabel={t('search.aiLabel')}
              onPress={() => void triggerAiLookup(trimmedRaw)}
              disabled={isSearchingAi}
              hitSlop={6}
              style={styles.aiSearchBtn}
            >
              {isSearchingAi ? (
                <ActivityIndicator size="small" color={COLORS.textOnDark} />
              ) : (
                <Ionicons
                  name="sparkles"
                  size={15}
                  color={COLORS.textOnDark}
                />
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Quick / Matching Chips + Ask AI Chip */}
        {(matches.length > 0 || showAskAiChip) && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}
          >
            {showAskAiChip && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => void triggerAiLookup(trimmedRaw)}
                disabled={isSearchingAi}
                style={styles.askAiChip}
              >
                <Ionicons
                  name="sparkles"
                  size={13}
                  color={COLORS.emeraldText}
                />
                <Text style={styles.askAiChipText}>
                  {t('search.askAi', { query: trimmedRaw })}
                </Text>
              </TouchableOpacity>
            )}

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

        {/* Loading State for AI Search */}
        {isSearchingAi && !activeRecord ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator size="large" color={COLORS.emerald} />
            <Text style={styles.emptyTitle}>
              {t('search.analyzingTitle', { query: trimmedRaw })}
            </Text>
            <Text style={styles.emptyBody}>{t('search.analyzingBody')}</Text>
          </View>
        ) : activeRecord ? (
          <View style={styles.detailsWrap}>
            {isSearchingAi && (
              <View style={styles.inlineLoadingBanner}>
                <ActivityIndicator size="small" color={COLORS.emeraldText} />
                <Text style={styles.inlineLoadingText}>
                  {t('search.inlineAsking', { query: trimmedRaw })}
                </Text>
              </View>
            )}

            {isResultLocked ? (
              <View style={styles.lockedSection}>
                <View style={styles.lockedHeaderCard}>
                  <Text style={styles.inciTitle}>{activeRecord.inciName}</Text>
                  <View style={styles.lockedBadge}>
                    <Ionicons
                      name="lock-closed"
                      size={12}
                      color={COLORS.coralText}
                    />
                    <Text style={styles.lockedBadgeText}>
                      {t('search.limitLockedTitle')}
                    </Text>
                  </View>
                </View>

                <View style={styles.lockedBlurShell}>
                  <View
                    pointerEvents="none"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={[
                      styles.lockedCardsContent,
                      Platform.OS === 'web'
                        ? ({
                            filter: 'blur(10px)',
                            userSelect: 'none',
                          } as object)
                        : null,
                    ]}
                  >
                    <View style={styles.summaryCard}>
                      <View style={styles.summaryHeader}>
                        <View style={styles.summaryTitleCol}>
                          <Text
                            style={[
                              styles.inciSubtitle,
                              Platform.OS !== 'web' && styles.ghostTextDark,
                            ]}
                          >
                            •••••••••••• • •/5
                          </Text>
                        </View>
                        <View style={styles.lockedScorePill}>
                          <Text
                            style={[
                              styles.scorePillText,
                              Platform.OS !== 'web'
                                ? styles.ghostTextDark
                                : styles.lockedMaskColor,
                            ]}
                          >
                            ••/100
                          </Text>
                        </View>
                      </View>

                      <View style={styles.metricsRow}>
                        <View style={styles.metricBox}>
                          <Text
                            style={[
                              styles.metricLabel,
                              Platform.OS !== 'web' && styles.ghostTextDark,
                            ]}
                          >
                            {t('metric.comedogenic')}
                          </Text>
                          <Text
                            style={[
                              styles.metricValue,
                              Platform.OS !== 'web' && styles.ghostTextDark,
                            ]}
                          >
                            •/5 •••••••
                          </Text>
                        </View>
                        <View style={styles.metricBox}>
                          <Text
                            style={[
                              styles.metricLabel,
                              Platform.OS !== 'web' && styles.ghostTextDark,
                            ]}
                          >
                            {t('metric.fungalAcne')}
                          </Text>
                          <Text
                            style={[
                              styles.metricValue,
                              Platform.OS !== 'web' && styles.ghostTextDark,
                            ]}
                          >
                            ••••••••••
                          </Text>
                        </View>
                        <View style={styles.metricBox}>
                          <Text
                            style={[
                              styles.metricLabel,
                              Platform.OS !== 'web' && styles.ghostTextDark,
                            ]}
                          >
                            {t('metric.irritation')}
                          </Text>
                          <Text
                            style={[
                              styles.metricValue,
                              Platform.OS !== 'web' && styles.ghostTextDark,
                            ]}
                          >
                            ••••••••
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.verdictCard}>
                      <Text
                        style={[
                          styles.verdictEyebrow,
                          Platform.OS !== 'web' && styles.ghostTextLight,
                        ]}
                      >
                        {t('metric.quickVerdict')}
                      </Text>
                      <Text
                        style={[
                          styles.verdictText,
                          Platform.OS !== 'web' && styles.ghostTextLight,
                        ]}
                      >
                        •••• •••• •••••• ••••• •••••••• ••••• •••• •••••• ••••••
                        •••••• ••••• •••• •••••••
                      </Text>
                    </View>

                    <View style={styles.infoCard}>
                      <Text
                        style={[
                          styles.infoHeaderNeutral,
                          Platform.OS !== 'web' && styles.ghostTextDark,
                        ]}
                      >
                        {t('metric.bestFor')}
                      </Text>
                      <View style={styles.tagsWrap}>
                        <View style={styles.lockedTagPlaceholder} />
                        <View style={styles.lockedTagPlaceholderWide} />
                      </View>
                    </View>

                    <View style={styles.infoCard}>
                      <Text
                        style={[
                          styles.infoHeaderNeutral,
                          Platform.OS !== 'web' && styles.ghostTextDark,
                        ]}
                      >
                        {t('metric.keyBenefits')}
                      </Text>
                      <Text
                        style={[
                          styles.benefitText,
                          Platform.OS !== 'web' && styles.ghostTextDark,
                        ]}
                      >
                        •••••••• •••••• •••••••••• •••••• ••••••• ••••••••
                      </Text>
                    </View>
                  </View>

                  {Platform.OS !== 'web' && (
                    <BlurView
                      intensity={75}
                      tint="light"
                      blurMethod="dimezisBlurView"
                      style={styles.blurOverlay}
                    />
                  )}
                  <View style={styles.blurScrim} pointerEvents="none" />

                  <View style={styles.lockOverlayWrap}>
                    <View style={styles.lockCtaCard}>
                      <View style={styles.lockIconCircle}>
                        <Ionicons
                          name="lock-closed"
                          size={22}
                          color={COLORS.emeraldGlow}
                        />
                      </View>
                      <Text style={styles.lockCtaTitle}>
                        {t('search.limitLockedTitle')}
                      </Text>
                      <Text style={styles.lockCtaBody}>
                        {t('search.limitLockedBody', {
                          limit: FREE_SEARCH_LIMIT,
                        })}
                      </Text>
                      <TouchableOpacity
                        activeOpacity={0.86}
                        style={styles.lockCtaBtn}
                        onPress={openSearchPaywall}
                      >
                        <Ionicons
                          name="ribbon-outline"
                          size={16}
                          color={COLORS.textOnDark}
                        />
                        <Text style={styles.lockCtaBtnText}>
                          {t('search.limitLockedCta')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              </View>
            ) : (
              <>
                <View style={styles.summaryCard}>
                  <View style={styles.summaryHeader}>
                    <View style={styles.summaryTitleCol}>
                      <Text style={styles.inciTitle}>
                        {activeRecord.inciName}
                      </Text>
                      <Text style={styles.inciSubtitle}>
                        {activeRecord.category} •{' '}
                        {t('metric.comedogenicOutOf5', {
                          rating: activeRecord.comedogenicRating,
                        })}
                        {isTranslating
                          ? ` • ${t('ingredient.translating')}`
                          : ''}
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
                        style={[
                          styles.scorePillText,
                          { color: scoreColors.text },
                        ]}
                      >
                        {activeRecord.safetyScore}/100
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metricsRow}>
                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>
                        {t('metric.comedogenic')}
                      </Text>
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
                          ? t('metric.nonClogging')
                          : activeRecord.comedogenicRating <= 2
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
                          activeRecord.fungalAcneTrigger
                            ? { color: COLORS.amberText }
                            : { color: COLORS.emeraldText },
                        ]}
                      >
                        {activeRecord.fungalAcneTrigger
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
                          (activeRecord.irritationRisk === 'High' ||
                            activeRecord.irritationRisk === 'Moderate') && {
                            color: COLORS.coralText,
                          },
                        ]}
                      >
                        {t('metric.riskLevel', {
                          risk: irritationLabel(t, activeRecord.irritationRisk),
                        })}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.verdictCard}>
                  <Text style={styles.verdictEyebrow}>
                    {t('metric.quickVerdict')}
                  </Text>
                  <Text style={styles.verdictText}>
                    {activeRecord.quickVerdict}
                  </Text>
                </View>

                {activeRecord.bestFor.length > 0 && (
                  <View style={styles.infoCard}>
                    <View style={styles.infoHeaderRow}>
                      <Ionicons
                        name="checkmark"
                        size={16}
                        color={COLORS.emerald}
                      />
                      <Text style={styles.infoHeaderSafe}>
                        {t('metric.bestFor')}
                      </Text>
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
                      <Text style={styles.infoHeaderWarn}>
                        {t('metric.watchOutIf')}
                      </Text>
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
                      <Text style={styles.infoHeaderNeutral}>
                        {t('metric.keyBenefits')}
                      </Text>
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
              </>
            )}
          </View>
        ) : activeError ? (
          <View style={styles.emptyCard}>
            <Ionicons
              name="alert-circle-outline"
              size={30}
              color={COLORS.coral}
            />
            <Text style={styles.emptyTitle}>{t('search.errorTitle')}</Text>
            <Text style={styles.emptyBody}>{activeError.message}</Text>
            <TouchableOpacity
              style={styles.resetBtn}
              onPress={() => void triggerAiLookup(trimmedRaw)}
            >
              <Text style={styles.resetBtnText}>{t('search.retryAi')}</Text>
            </TouchableOpacity>
          </View>
        ) : activeNotFound ? (
          <View style={styles.emptyCard}>
            <Ionicons
              name="search-outline"
              size={30}
              color={COLORS.textMuted}
            />
            <Text style={styles.emptyTitle}>{t('search.notFoundTitle')}</Text>
            <Text style={styles.emptyBody}>{activeNotFound.reason}</Text>
            <TouchableOpacity style={styles.resetBtn} onPress={handleClear}>
              <Text style={styles.resetBtnText}>
                {t('search.browsePopular')}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons
              name="sparkles-outline"
              size={30}
              color={COLORS.emerald}
            />
            <Text style={styles.emptyTitle}>{t('search.emptyTitle')}</Text>
            <Text style={styles.emptyBody}>{t('search.emptyBody')}</Text>
            {trimmedRaw.length >= 2 && (
              <TouchableOpacity
                style={styles.resetBtn}
                onPress={() => void triggerAiLookup(trimmedRaw)}
              >
                <Text style={styles.resetBtnText}>
                  {t('search.analyzeWithAi', { query: trimmedRaw })}
                </Text>
              </TouchableOpacity>
            )}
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
  aiSearchBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.forestCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsScroll: {
    gap: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  askAiChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.safeBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  askAiChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  inlineLoadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.safeBorder,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
  },
  inlineLoadingText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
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
  quotaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.safeBorder,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    marginBottom: SPACING.md,
  },
  quotaBannerExhausted: {
    backgroundColor: COLORS.coralSoft,
    borderColor: COLORS.coralBorder,
  },
  quotaLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quotaText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  quotaTextExhausted: {
    color: COLORS.coralText,
  },
  quotaUpgradePill: {
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  quotaUpgradePillUrgent: {
    backgroundColor: COLORS.coral,
  },
  quotaUpgradeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textOnDark,
  },
  lockedSection: {
    gap: SPACING.md,
  },
  lockedHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    ...SHADOW,
  },
  lockedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.coralSoft,
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  lockedBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.coralText,
  },
  lockedBlurShell: {
    position: 'relative',
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    minHeight: 330,
  },
  lockedCardsContent: {
    gap: SPACING.md,
  },
  lockedScorePill: {
    backgroundColor: COLORS.neutralSoft,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  lockedMaskColor: {
    color: COLORS.textMuted,
  },
  ghostTextDark: {
    color: 'transparent',
    textShadowColor: 'rgba(20, 42, 34, 0.55)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  ghostTextLight: {
    color: 'transparent',
    textShadowColor: 'rgba(247, 245, 240, 0.65)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  lockedTagPlaceholder: {
    width: 84,
    height: 28,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.safeSoft,
  },
  lockedTagPlaceholderWide: {
    width: 118,
    height: 28,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.safeSoft,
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
    backgroundColor: 'rgba(247, 245, 240, 0.55)',
  },
  lockOverlayWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  lockCtaCard: {
    width: '100%',
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.sm,
    ...SHADOW,
  },
  lockIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.forestCard,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  lockCtaTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    fontFamily: SERIF_FONT,
    textAlign: 'center',
  },
  lockCtaBody: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  lockCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: SPACING.xs,
  },
  lockCtaBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textOnDark,
  },
});
