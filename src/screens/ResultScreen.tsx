import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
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
import { IngredientDetailModal } from '../components/IngredientDetailModal';
import { ScoreRing } from '../components/ScoreRing';
import { SkinProfileModal } from '../components/SkinProfileModal';
import { useApp } from '../context/AppContext';
import {
  categoryLabel,
  concernLabel,
  localizeScannedAt,
  skinTypeLabel,
  useI18n,
} from '../i18n';
import { useLocalizedIngredients } from '../i18n/ingredientTranslation';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, RADIUS, SHADOW, SPACING } from '../theme/theme';
import type { AnalyzedIngredient } from '../types/inci';
import { analyzeIngredients, normalizeIngredientKey } from '../utils/analyzer';

type Props = NativeStackScreenProps<RootStackParamList, 'Result'>;

export const ResultScreen: React.FC<Props> = ({ navigation, route }) => {
  const {
    productName,
    brand,
    productMeta,
    category,
    rawIngredients,
    photoUri,
    officialImageUrl,
    matchSource,
    shelfItemId,
    initialRecords,
  } = route.params;
  const {
    profile,
    setProfile,
    shelf,
    dynamicIngredients,
    saveToShelf,
    removeFromShelf,
  } = useApp();
  const { t } = useI18n();

  const [selectedIngredient, setSelectedIngredient] =
    useState<AnalyzedIngredient | null>(null);
  const [profileModalVisible, setProfileModalVisible] = useState(false);
  const [currentShelfId, setCurrentShelfId] = useState<string | undefined>(
    shelfItemId
  );

  useEffect(() => {
    setCurrentShelfId(shelfItemId);
  }, [shelfItemId]);

  const savedEntry = useMemo(() => {
    if (!currentShelfId) return undefined;
    return shelf.find((item) => item.id === currentShelfId);
  }, [shelf, currentShelfId]);

  const mergedExtraRecords = useMemo(() => {
    if (!initialRecords || initialRecords.length === 0) {
      return dynamicIngredients;
    }
    const merged = { ...dynamicIngredients };
    for (const rec of initialRecords) {
      const canonicalKey = normalizeIngredientKey(rec.inciName);
      if (canonicalKey) merged[canonicalKey] = rec;
      for (const alias of rec.aliases) {
        const aliasKey = normalizeIngredientKey(alias);
        if (aliasKey) merged[aliasKey] = rec;
      }
    }
    return merged;
  }, [dynamicIngredients, initialRecords]);

  const displayName = savedEntry?.name || productName;

  const result = useMemo(
    () =>
      analyzeIngredients({
        productName: displayName,
        productMeta,
        rawText: rawIngredients,
        profile,
        extraRecords: mergedExtraRecords,
      }),
    [displayName, productMeta, rawIngredients, profile, mergedExtraRecords]
  );

  // Localize clinical explanations for watch-out cards in the active language.
  const watchOutSourceRecords = useMemo(
    () => result.watchOut.map((item) => item.record),
    [result.watchOut]
  );
  const { records: localizedWatchOutRecords } = useLocalizedIngredients(
    watchOutSourceRecords
  );

  const displayBrand = brand || savedEntry?.brand;
  const displayOfficialImg = officialImageUrl || savedEntry?.officialImageUrl;
  const displayPhotoUri = photoUri || savedEntry?.photoUri;
  const displayImageUri = displayOfficialImg || displayPhotoUri;
  const displayMatchSource = matchSource || savedEntry?.matchSource;

  const handleToggleShelf = () => {
    if (savedEntry) {
      removeFromShelf(savedEntry.id);
      setCurrentShelfId(undefined);
    } else {
      const created = saveToShelf({
        name: result.productName,
        brand: displayBrand,
        category: category || 'Skincare',
        meta: result.productMeta,
        rawIngredients,
        photoUri: displayPhotoUri,
        officialImageUrl: displayOfficialImg,
        matchSource: displayMatchSource,
      });
      setCurrentShelfId(created.id);
    }
  };

  const verdictBadgeColors =
    result.verdictTone === 'danger'
      ? {
          bg: 'rgba(228, 94, 62, 0.16)',
          border: 'rgba(228, 94, 62, 0.45)',
          text: '#F79A84',
          icon: 'warning-outline' as const,
        }
      : result.verdictTone === 'warning'
        ? {
            bg: 'rgba(217, 138, 43, 0.16)',
            border: 'rgba(217, 138, 43, 0.45)',
            text: '#F5C47B',
            icon: 'alert-circle-outline' as const,
          }
        : {
            bg: 'rgba(67, 186, 141, 0.16)',
            border: 'rgba(67, 186, 141, 0.45)',
            text: '#7EE2BC',
            icon: 'checkmark-circle-outline' as const,
          };

  const verdictLabelText =
    result.verdictTone === 'danger'
      ? t('result.verdictDanger')
      : result.verdictTone === 'warning'
        ? t('result.verdictWarning')
        : t('result.verdictSafe');

  const getBadgeLabel = (item: AnalyzedIngredient) => {
    if (item.status === 'pore_clogger' && item.record) {
      return t('result.badgeClogger', { rating: item.record.comedogenicRating });
    }
    if (item.status === 'fungal_trigger') return t('result.badgeFungal');
    if (item.status === 'irritant') return t('result.badgeIrritant');
    if (item.status === 'safe') return t('result.badgeSafe');
    return t('result.badgePending');
  };

  const warningSegmentCount = result.fungalTriggerCount + result.irritantCount;

  const profileChipLabels = [
    skinTypeLabel(t, profile.skinType),
    ...profile.concerns.map((c) => concernLabel(t, c)),
  ];

  const badgeLabelText = displayOfficialImg
    ? t('result.officialPhoto')
    : t('result.capturedPhoto');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="dark" />

      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          accessibilityLabel={t('common.back')}
          activeOpacity={0.82}
          onPress={() => navigation.goBack()}
          style={styles.iconCircleBtn}
        >
          <Ionicons name="chevron-back" size={20} color={COLORS.textPrimary} />
        </TouchableOpacity>

        <View style={styles.topCenter}>
          <Text style={styles.topTitle} numberOfLines={1}>
            {displayBrand
              ? `${displayBrand} • ${result.productName}`
              : result.productName}
          </Text>
          <Text style={styles.topSubtitle} numberOfLines={1}>
            {(() => {
              const countText =
                result.totalCount === 1
                  ? t('result.ingredientOne', { count: result.totalCount })
                  : t('result.ingredientMany', { count: result.totalCount });
              if (
                savedEntry?.scannedAt &&
                Date.now() - savedEntry.scannedAt >= 24 * 60 * 60 * 1000
              ) {
                return `${countText} • ${localizeScannedAt(
                  t,
                  savedEntry.scannedAtLabel,
                  savedEntry.scannedAt
                )}`;
              }
              return t('result.scannedJustNow', { count: countText });
            })()}
          </Text>
        </View>

        <TouchableOpacity
          accessibilityLabel={
            savedEntry ? t('result.removeLabel') : t('result.saveLabel')
          }
          activeOpacity={0.82}
          onPress={handleToggleShelf}
          style={[
            styles.iconCircleBtn,
            savedEntry && styles.iconCircleBtnSaved,
          ]}
        >
          <Ionicons
            name={savedEntry ? 'bookmark' : 'bookmark-outline'}
            size={18}
            color={savedEntry ? COLORS.emeraldText : COLORS.textPrimary}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Product Photo & Brand Card */}
        {(displayImageUri || displayBrand) && (
          <View style={styles.photoCard}>
            {displayImageUri ? (
              <View
                style={[
                  styles.photoFrame,
                  displayOfficialImg && styles.photoFrameStudio,
                ]}
              >
                <Image
                  source={{ uri: displayImageUri }}
                  style={styles.photoThumb}
                  resizeMode={displayOfficialImg ? 'contain' : 'cover'}
                />
              </View>
            ) : (
              <View style={styles.photoPlaceholder}>
                <Ionicons
                  name="flask-outline"
                  size={26}
                  color={COLORS.emeraldText}
                />
              </View>
            )}

            <View style={styles.photoMetaCol}>
              <Text style={styles.photoEyebrow}>
                {displayBrand
                  ? displayBrand.toUpperCase()
                  : t('result.scannedProduct')}
              </Text>
              <Text style={styles.photoTitle} numberOfLines={2}>
                {result.productName}
              </Text>
              <View style={styles.photoBadgeRow}>
                {displayImageUri && (
                  <View style={styles.sourcePill}>
                    <Ionicons
                      name={
                        displayOfficialImg
                          ? 'checkmark-circle'
                          : 'camera-outline'
                      }
                      size={11}
                      color={COLORS.emeraldText}
                    />
                    <Text style={styles.sourcePillText}>{badgeLabelText}</Text>
                  </View>
                )}
                {category ? (
                  <Text style={styles.photoCategoryText}>
                    {categoryLabel(t, category)}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        )}

        {result.totalCount === 0 ? (
          <View style={styles.noIngCard}>
            <View style={styles.noIngIconWrap}>
              <Ionicons
                name="flask-outline"
                size={28}
                color={COLORS.emeraldText}
              />
            </View>
            <Text style={styles.noIngTitle}>
              {t('result.noIngredientsTitle')}
            </Text>
            <Text style={styles.noIngBody}>
              {t('result.noIngredientsBody')}
            </Text>
            {savedEntry?.notes ? (
              <View style={styles.noIngNotesBox}>
                <Text style={styles.noIngNotesText}>{savedEntry.notes}</Text>
              </View>
            ) : null}
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() =>
                navigation.navigate('MainTabs', {
                  screen: 'Scan',
                  params: {
                    resetAt: Date.now(),
                    prefillBrand: displayBrand,
                    prefillName: displayName,
                    prefillCategory: category || savedEntry?.category,
                    prefillShelfId: savedEntry?.id,
                  },
                })
              }
              style={styles.noIngCtaBtn}
            >
              <Ionicons name="scan-outline" size={18} color={COLORS.textOnDark} />
              <Text style={styles.scanAgainText}>
                {t('result.noIngredientsCta')}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Hero Dark Score Card */}
            <View style={styles.heroCard}>
              <View style={styles.heroTopRow}>
                <ScoreRing score={result.score} tone={result.verdictTone} />

                <View style={styles.heroRight}>
                  <View
                    style={[
                      styles.verdictPill,
                      {
                        backgroundColor: verdictBadgeColors.bg,
                        borderColor: verdictBadgeColors.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={verdictBadgeColors.icon}
                      size={14}
                      color={verdictBadgeColors.text}
                    />
                    <Text
                      style={[
                        styles.verdictPillText,
                        { color: verdictBadgeColors.text },
                      ]}
                    >
                      {verdictLabelText}
                    </Text>
                  </View>

                  <Text style={styles.heroDesc}>
                    {t('result.tailoredFor', {
                      skinType: skinTypeLabel(t, profile.skinType),
                    })}
                  </Text>

                  <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={() => setProfileModalVisible(true)}
                    style={styles.profileChipsWrap}
                  >
                    {profileChipLabels.map((label) => (
                      <View key={label} style={styles.profileChip}>
                        <Text style={styles.profileChipText}>{label}</Text>
                      </View>
                    ))}
                    <View style={styles.editChip}>
                      <Ionicons
                        name="pencil"
                        size={10}
                        color={COLORS.emeraldGlow}
                      />
                      <Text style={styles.editChipText}>{t('common.edit')}</Text>
                    </View>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.heroDivider} />

              {/* Multi-segment breakdown bar (NO Unlisted segment) */}
              <View style={styles.segmentTrack}>
                {result.poreCloggerCount > 0 && (
                  <View
                    style={[
                      styles.segment,
                      {
                        flex: result.poreCloggerCount,
                        backgroundColor: COLORS.coral,
                      },
                    ]}
                  />
                )}
                {warningSegmentCount > 0 && (
                  <View
                    style={[
                      styles.segment,
                      {
                        flex: warningSegmentCount,
                        backgroundColor: COLORS.amber,
                      },
                    ]}
                  />
                )}
                {result.safeCount > 0 && (
                  <View
                    style={[
                      styles.segment,
                      {
                        flex: result.safeCount,
                        backgroundColor: COLORS.emeraldGlow,
                      },
                    ]}
                  />
                )}
              </View>

              {/* Breakdown legend (NO Unlisted item) */}
              <View style={styles.legendRow}>
                <Text style={[styles.legendItem, { color: '#F79A84' }]}>
                  •{' '}
                  {result.poreCloggerCount === 1
                    ? t('result.poreCloggerOne', { count: result.poreCloggerCount })
                    : t('result.poreCloggerMany', {
                        count: result.poreCloggerCount,
                      })}
                </Text>
                <Text style={[styles.legendItem, { color: '#F5C47B' }]}>
                  •{' '}
                  {result.fungalTriggerCount === 1
                    ? t('result.fungalTriggerOne', {
                        count: result.fungalTriggerCount,
                      })
                    : t('result.fungalTriggerMany', {
                        count: result.fungalTriggerCount,
                      })}
                </Text>
                {result.irritantCount > 0 && (
                  <Text style={[styles.legendItem, { color: '#F7B48A' }]}>
                    •{' '}
                    {result.irritantCount === 1
                      ? t('result.irritantOne', { count: result.irritantCount })
                      : t('result.irritantMany', { count: result.irritantCount })}
                  </Text>
                )}
                <Text style={[styles.legendItem, { color: '#7EE2BC' }]}>
                  • {t('result.safeCount', { count: result.safeCount })}
                </Text>
              </View>
            </View>

            {/* Watch Out Section */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>
                {t('result.watchOutTitle', { count: result.watchOut.length })}
              </Text>
              {result.watchOut.length > 0 && (
                <Text style={styles.tapHint}>{t('result.tapInspect')}</Text>
              )}
            </View>

            {result.watchOut.length > 0 ? (
              <View style={styles.watchOutList}>
                {result.watchOut.map((item, idx) => {
                  const isPoreOrIrritant =
                    item.status === 'pore_clogger' || item.status === 'irritant';
                  const localizedReason =
                    localizedWatchOutRecords[idx]?.whyItAffectsYou || item.reason;
                  return (
                    <TouchableOpacity
                      key={`${item.rawName}-${idx}`}
                      activeOpacity={0.82}
                      onPress={() => setSelectedIngredient(item)}
                      style={[
                        styles.watchOutCard,
                        {
                          borderColor: isPoreOrIrritant
                            ? COLORS.coralBorder
                            : COLORS.amberBorder,
                        },
                      ]}
                    >
                      <View style={styles.watchOutTopRow}>
                        <Text style={styles.watchOutName} numberOfLines={1}>
                          {item.displayName}
                        </Text>
                        <View
                          style={[
                            styles.watchBadge,
                            {
                              backgroundColor: isPoreOrIrritant
                                ? COLORS.coralSoft
                                : COLORS.amberSoft,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.watchBadgeText,
                              {
                                color: isPoreOrIrritant
                                  ? COLORS.coralText
                                  : COLORS.amberText,
                              },
                            ]}
                          >
                            {getBadgeLabel(item)}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.watchOutReason}>
                        <Text style={styles.watchOutReasonLabel}>
                          {t('result.whyAffectsYou')}
                        </Text>
                        {localizedReason}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <View style={styles.allClearCard}>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={22}
                  color={COLORS.emerald}
                />
                <View style={styles.allClearTextWrap}>
                  <Text style={styles.allClearTitle}>
                    {t('result.allClearTitle')}
                  </Text>
                  <Text style={styles.allClearBody}>
                    {t('result.allClearBody')}
                  </Text>
                </View>
              </View>
            )}

            {/* Safe Section */}
            <View style={[styles.sectionHeaderRow, styles.sectionGap]}>
              <Text style={styles.sectionTitle}>
                {t('result.safeTitle', { count: result.safe.length })}
              </Text>
              {result.safe.length > 0 && (
                <Text style={styles.tapHintMuted}>{t('result.tapChip')}</Text>
              )}
            </View>

            {result.safe.length > 0 ? (
              <View style={styles.chipsWrap}>
                {result.safe.map((item, idx) => (
                  <TouchableOpacity
                    key={`${item.rawName}-${idx}`}
                    activeOpacity={0.8}
                    onPress={() => setSelectedIngredient(item)}
                    style={styles.safeChip}
                  >
                    <View style={styles.safeDot} />
                    <Text style={styles.safeChipText}>{item.displayName}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <Text style={styles.emptySectionText}>{t('result.emptySafe')}</Text>
            )}

            {/* Bottom Actions */}
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() =>
                navigation.navigate('MainTabs', {
                  screen: 'Scan',
                  params: { resetAt: Date.now() },
                })
              }
              style={styles.scanAgainBtn}
            >
              <Ionicons name="scan-outline" size={18} color={COLORS.textOnDark} />
              <Text style={styles.scanAgainText}>{t('result.scanAnother')}</Text>
            </TouchableOpacity>
          </>
        )}

        <Text style={styles.disclaimerText}>{t('result.disclaimer')}</Text>
      </ScrollView>

      <IngredientDetailModal
        ingredient={selectedIngredient}
        visible={selectedIngredient !== null}
        onClose={() => setSelectedIngredient(null)}
      />

      <SkinProfileModal
        visible={profileModalVisible}
        profile={profile}
        onApply={setProfile}
        onClose={() => setProfileModalVisible(false)}
      />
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    gap: SPACING.sm,
  },
  iconCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW,
  },
  iconCircleBtnSaved: {
    backgroundColor: COLORS.emeraldSoft,
    borderColor: COLORS.safeBorder,
  },
  topCenter: {
    flex: 1,
    alignItems: 'center',
  },
  topTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  topSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textMuted,
    marginTop: 2,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  photoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: SPACING.sm + 2,
    marginBottom: SPACING.md,
    ...SHADOW,
  },
  photoFrame: {
    width: 72,
    height: 72,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    backgroundColor: COLORS.neutralSoft,
  },
  photoFrameStudio: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 4,
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  photoPlaceholder: {
    width: 72,
    height: 72,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoMetaCol: {
    flex: 1,
    gap: 3,
  },
  photoEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.emeraldText,
  },
  photoTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  photoBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  sourcePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  sourcePillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  photoCategoryText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  heroCard: {
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    marginBottom: SPACING.xl,
    ...SHADOW,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
  },
  heroRight: {
    flex: 1,
    gap: 8,
  },
  verdictPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  verdictPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  heroDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textOnDarkMuted,
  },
  heroDescStrong: {
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  profileChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  profileChip: {
    backgroundColor: COLORS.forestSurface,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  profileChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textOnDark,
  },
  editChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(67, 186, 141, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(67, 186, 141, 0.35)',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  editChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.emeraldGlow,
  },
  heroDivider: {
    height: 1,
    backgroundColor: COLORS.forestBorder,
    marginVertical: SPACING.md,
  },
  segmentTrack: {
    flexDirection: 'row',
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: COLORS.forestTrack,
    gap: 2,
  },
  segment: {
    height: '100%',
    borderRadius: 3,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 10,
  },
  legendItem: {
    fontSize: 11,
    fontWeight: '700',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  sectionGap: {
    marginTop: SPACING.xl,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  tapHint: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  tapHintMuted: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  watchOutList: {
    gap: SPACING.sm,
  },
  watchOutCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.lg,
    borderWidth: 1.3,
    padding: SPACING.md,
    ...SHADOW,
  },
  watchOutTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginBottom: 6,
  },
  watchOutName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  watchBadge: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  watchBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  watchOutReason: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  watchOutReasonLabel: {
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  allClearCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.safeSoft,
    borderWidth: 1,
    borderColor: COLORS.safeBorder,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
  },
  allClearTextWrap: {
    flex: 1,
  },
  allClearTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.emeraldText,
    marginBottom: 2,
  },
  allClearBody: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  safeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.safeBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  safeDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.safeGreen,
  },
  safeChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emptySectionText: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontStyle: 'italic',
  },
  scanAgainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.xl,
    paddingVertical: 15,
    marginTop: SPACING.xxl,
  },
  scanAgainText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  disclaimerText: {
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: SPACING.md,
  },
  noIngCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.md,
    ...SHADOW,
  },
  noIngIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noIngTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  noIngBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  noIngNotesBox: {
    alignSelf: 'stretch',
    backgroundColor: COLORS.creamBg,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  noIngNotesText: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  noIngCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.xl,
    paddingVertical: 14,
    paddingHorizontal: SPACING.xl,
    alignSelf: 'stretch',
    marginTop: SPACING.xs,
  },
});
