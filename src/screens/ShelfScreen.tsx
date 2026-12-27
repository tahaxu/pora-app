import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import { ConflictWarningCard } from '../components/ConflictWarningCard';
import { useApp } from '../context/AppContext';
import { categoryLabel, localizeScannedAt, useI18n } from '../i18n';
import type { MainTabParamList, RootStackParamList } from '../navigation/types';
import { COLORS, RADIUS, SERIF_FONT, SHADOW, SPACING } from '../theme/theme';
import { PRODUCT_CATEGORIES, type ShelfProduct } from '../types/inci';
import { analyzeIngredients } from '../utils/analyzer';
import { detectProductConflicts } from '../utils/conflictEngine';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Shelf'>,
  NativeStackScreenProps<RootStackParamList>
>;

type ShelfFilter = 'all' | 'attention' | 'safe';

export const ShelfScreen: React.FC<Props> = ({ navigation }) => {
  const {
    shelf,
    wishlist,
    profile,
    isPro,
    dynamicIngredients,
    updateShelfItem,
    removeFromShelf,
  } = useApp();
  const { t } = useI18n();
  const [filter, setFilter] = useState<ShelfFilter>('all');
  const [editingItem, setEditingItem] = useState<ShelfProduct | null>(null);
  const [draftBrand, setDraftBrand] = useState('');
  const [draftName, setDraftName] = useState('');
  const [draftCategory, setDraftCategory] = useState<string>('Skincare');
  const [editError, setEditError] = useState(false);

  const openEditModal = (item: ShelfProduct) => {
    setEditingItem(item);
    setDraftBrand(item.brand ?? '');
    setDraftName(item.name);
    setDraftCategory(item.category || 'Skincare');
    setEditError(false);
  };

  const closeEditModal = () => {
    setEditingItem(null);
    setEditError(false);
  };

  const handleSaveEdit = () => {
    if (!editingItem) return;
    const cleanName = draftName.trim();
    if (!cleanName) {
      setEditError(true);
      return;
    }
    updateShelfItem(editingItem.id, {
      name: cleanName,
      brand: draftBrand.trim() || undefined,
      category: draftCategory,
    });
    closeEditModal();
  };

  const handleDeleteShelfItem = () => {
    if (!editingItem) return;
    removeFromShelf(editingItem.id);
    closeEditModal();
  };

  useEffect(() => {
    if (shelf.length === 0 && filter !== 'all') {
      setFilter('all');
    }
  }, [shelf.length, filter]);

  const evaluatedItems = useMemo(() => {
    return shelf.map((item) => {
      const analysis = analyzeIngredients({
        productName: item.name,
        productMeta: item.meta,
        rawText: item.rawIngredients,
        profile,
        extraRecords: dynamicIngredients,
      });
      const hasIngredients = analysis.totalCount > 0;
      return { item, analysis, hasIngredients };
    });
  }, [shelf, profile, dynamicIngredients]);

  const shelfConflicts = useMemo(
    () => detectProductConflicts(shelf, dynamicIngredients),
    [shelf, dynamicIngredients]
  );

  const scoredItems = useMemo(
    () => evaluatedItems.filter((x) => x.hasIngredients),
    [evaluatedItems]
  );
  const safeCount = useMemo(
    () => scoredItems.filter((x) => x.analysis.score >= 75).length,
    [scoredItems]
  );
  const cautionCount = useMemo(
    () =>
      scoredItems.filter(
        (x) => x.analysis.score >= 50 && x.analysis.score < 75
      ).length,
    [scoredItems]
  );
  const swapCount = useMemo(
    () => scoredItems.filter((x) => x.analysis.score < 50).length,
    [scoredItems]
  );
  const attentionCount = cautionCount + swapCount;

  const filteredItems = useMemo(() => {
    if (filter === 'safe') {
      return evaluatedItems.filter(
        (x) => x.hasIngredients && x.analysis.score >= 75
      );
    }
    if (filter === 'attention') {
      return evaluatedItems.filter(
        (x) => x.hasIngredients && x.analysis.score < 75
      );
    }
    return evaluatedItems;
  }, [evaluatedItems, filter]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header with prominent Wishlist button */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Text style={styles.headline}>{t('shelf.headline')}</Text>
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>
                {evaluatedItems.length === 1
                  ? t('shelf.productOne', { count: evaluatedItems.length })
                  : t('shelf.productMany', { count: evaluatedItems.length })}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Wishlist')}
            accessibilityRole="button"
            accessibilityLabel={t('shelf.wishlistBtn')}
            style={styles.wishlistBtn}
          >
            <Ionicons name="heart-outline" size={16} color={COLORS.emeraldGlow} />
            <Text style={styles.wishlistBtnText}>{t('shelf.wishlistBtn')}</Text>
            {wishlist.length > 0 ? (
              <View style={styles.wishlistBadge}>
                <Text style={styles.wishlistBadgeText}>{wishlist.length}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>

        {/* Ingredient Conflict Warning Card (PRO clear, FREE blurred) */}
        <ConflictWarningCard
          conflicts={shelfConflicts}
          isPro={isPro}
          context="shelf"
          onUnlockPress={() =>
            navigation.navigate('Paywall', {
              mode: 'limit',
              limitSource: 'conflicts',
            })
          }
        />

        {scoredItems.length > 0 && (
          <>
            {/* Summary Banner */}
            <View style={styles.summaryBanner}>
              <Text style={styles.summaryText}>
                {t('shelf.summarySafe', {
                  safe: safeCount,
                  total: scoredItems.length,
                })}
                {swapCount > 0 ? (
                  <>
                    {' '}•{' '}
                    <Text style={styles.summaryWarn}>
                      {t('shelf.summarySwap', { swap: swapCount })}
                    </Text>
                  </>
                ) : null}
              </Text>
              <View style={styles.progressTrack}>
                {safeCount > 0 && (
                  <View
                    style={[
                      styles.progressSegment,
                      { flex: safeCount, backgroundColor: COLORS.emeraldGlow },
                    ]}
                  />
                )}
                {cautionCount > 0 && (
                  <View
                    style={[
                      styles.progressSegment,
                      { flex: cautionCount, backgroundColor: COLORS.amber },
                    ]}
                  />
                )}
                {swapCount > 0 && (
                  <View
                    style={[
                      styles.progressSegment,
                      { flex: swapCount, backgroundColor: COLORS.coral },
                    ]}
                  />
                )}
              </View>
            </View>

            {/* Filter Segmented Bar */}
            <View style={styles.filterTrack}>
              {(
                [
                  {
                    key: 'all',
                    label: t('shelf.filterAll', { count: evaluatedItems.length }),
                  },
                  {
                    key: 'attention',
                    label: t('shelf.filterAttention', { count: attentionCount }),
                  },
                  {
                    key: 'safe',
                    label: t('shelf.filterSafe', { count: safeCount }),
                  },
                ] as { key: ShelfFilter; label: string }[]
              ).map((tab) => {
                const active = filter === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    activeOpacity={0.84}
                    onPress={() => setFilter(tab.key)}
                    style={[styles.filterBtn, active && styles.filterBtnActive]}
                  >
                    <Text
                      style={[
                        styles.filterLabel,
                        active && styles.filterLabelActive,
                      ]}
                      numberOfLines={2}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {/* Product List */}
        {filteredItems.length > 0 ? (
          <View style={styles.list}>
            {filteredItems.map(({ item, analysis, hasIngredients }) => {
              const needsSwap = hasIngredients && analysis.score < 50;
              const isCaution =
                hasIngredients && analysis.score >= 50 && analysis.score < 75;
              const thumbUri = item.officialImageUrl || item.photoUri;

              const scoreBoxStyle = !hasIngredients
                ? {
                    bg: COLORS.neutralSoft,
                    border: COLORS.borderLight,
                    text: COLORS.textMuted,
                    badgeBg: COLORS.neutralDot,
                  }
                : needsSwap
                  ? {
                      bg: COLORS.coralSoft,
                      border: COLORS.coralBorder,
                      text: COLORS.coralText,
                      badgeBg: COLORS.coral,
                    }
                  : isCaution
                    ? {
                        bg: COLORS.amberSoft,
                        border: COLORS.amberBorder,
                        text: COLORS.amberText,
                        badgeBg: COLORS.amber,
                      }
                    : {
                        bg: COLORS.safeSoft,
                        border: COLORS.safeBorder,
                        text: COLORS.emeraldText,
                        badgeBg: COLORS.emerald,
                      };

              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.84}
                  onPress={() =>
                    navigation.navigate('Result', {
                      productName: item.name,
                      brand: item.brand,
                      productMeta: item.meta,
                      category: item.category,
                      rawIngredients: item.rawIngredients,
                      photoUri: item.photoUri,
                      officialImageUrl: item.officialImageUrl,
                      matchSource: item.matchSource,
                      shelfItemId: item.id,
                    })
                  }
                  style={styles.productCard}
                >
                  {thumbUri ? (
                    <View style={styles.thumbWrap}>
                      <View
                        style={[
                          styles.thumbBox,
                          item.officialImageUrl && styles.thumbBoxStudio,
                        ]}
                      >
                        <Image
                          source={{ uri: thumbUri }}
                          style={styles.thumbImg}
                          resizeMode={
                            item.officialImageUrl ? 'contain' : 'cover'
                          }
                        />
                      </View>
                      {hasIngredients ? (
                        <View
                          style={[
                            styles.scoreOverlayBadge,
                            { backgroundColor: scoreBoxStyle.badgeBg },
                          ]}
                        >
                          <Text style={styles.scoreOverlayText}>
                            {analysis.score}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  ) : hasIngredients ? (
                    <View
                      style={[
                        styles.scoreSquare,
                        {
                          backgroundColor: scoreBoxStyle.bg,
                          borderColor: scoreBoxStyle.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.scoreText,
                          { color: scoreBoxStyle.text },
                        ]}
                      >
                        {analysis.score}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.pendingSquare}>
                      <Ionicons
                        name="flask-outline"
                        size={20}
                        color={COLORS.textMuted}
                      />
                    </View>
                  )}

                  <View style={styles.cardMiddle}>
                    {item.brand ? (
                      <Text style={styles.brandEyebrow} numberOfLines={1}>
                        {item.brand.toUpperCase()}
                      </Text>
                    ) : null}
                    <Text style={styles.productName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <View style={styles.metaRow}>
                      <View style={styles.categoryTag}>
                        <Text style={styles.categoryText}>
                          {categoryLabel(t, item.category)}
                        </Text>
                      </View>
                      <Text style={styles.timeText}>
                        {localizeScannedAt(
                          t,
                          item.scannedAtLabel,
                          item.scannedAt
                        )}
                      </Text>
                    </View>
                    {!hasIngredients && item.notes ? (
                      <Text style={styles.notePreview} numberOfLines={1}>
                        {item.notes}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.cardRight}>
                    <View
                      style={[
                        styles.statusPill,
                        !hasIngredients
                          ? styles.statusPillNeutral
                          : needsSwap
                            ? styles.statusPillDanger
                            : isCaution
                              ? styles.statusPillCaution
                              : styles.statusPillSafe,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusPillText,
                          !hasIngredients
                            ? styles.statusTextNeutral
                            : needsSwap
                              ? styles.statusTextDanger
                              : isCaution
                                ? styles.statusTextCaution
                                : styles.statusTextSafe,
                        ]}
                      >
                        {!hasIngredients
                          ? t('shelf.statusNoIngredients')
                          : needsSwap
                            ? t('shelf.statusSwap')
                            : isCaution
                              ? t('result.verdictWarning')
                              : t('shelf.statusSafe')}
                      </Text>
                    </View>
                    <View style={styles.cardActionsRow}>
                      <TouchableOpacity
                        accessibilityLabel={t('shelf.editProduct')}
                        hitSlop={6}
                        activeOpacity={0.78}
                        onPress={(e) => {
                          e.stopPropagation?.();
                          openEditModal(item);
                        }}
                        style={styles.editIconBtn}
                      >
                        <Ionicons
                          name="pencil-outline"
                          size={13}
                          color={COLORS.emeraldText}
                        />
                        <Text style={styles.editIconText}>
                          {t('common.edit')}
                        </Text>
                      </TouchableOpacity>
                      <Text style={styles.viewScanText}>
                        {hasIngredients
                          ? t('shelf.viewScan')
                          : t('shelf.addIngredients')}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons
              name="bookmark-outline"
              size={28}
              color={COLORS.textMuted}
            />
            <Text style={styles.emptyTitle}>
              {evaluatedItems.length === 0
                ? t('shelf.emptyShelfTitle')
                : t('shelf.emptyTitle')}
            </Text>
            <Text style={styles.emptyBody}>{t('shelf.emptyBody')}</Text>
            <TouchableOpacity
              style={styles.emptyBtn}
              onPress={() => navigation.navigate('Scan')}
            >
              <Text style={styles.emptyBtnText}>{t('shelf.goToScan')}</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Edit Brand, Product Name, Category & Remove Modal */}
      <Modal
        visible={editingItem !== null}
        transparent
        animationType="fade"
        onRequestClose={closeEditModal}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable style={styles.modalBackdropPress} onPress={closeEditModal}>
            <Pressable style={styles.modalCard} onPress={() => undefined}>
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                <Text style={styles.modalTitle}>
                  {t('shelf.editModalTitle')}
                </Text>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('shelf.editBrandLabel')}
                  </Text>
                  <TextInput
                    value={draftBrand}
                    onChangeText={setDraftBrand}
                    placeholder={t('scan.brandPlaceholder')}
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.modalInput}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('shelf.editNameLabel')}
                  </Text>
                  <TextInput
                    value={draftName}
                    onChangeText={(text) => {
                      setDraftName(text);
                      if (editError && text.trim()) setEditError(false);
                    }}
                    placeholder={t('scan.productPlaceholder')}
                    placeholderTextColor={COLORS.textMuted}
                    style={[
                      styles.modalInput,
                      editError && styles.modalInputError,
                    ]}
                  />
                  {editError && (
                    <Text style={styles.fieldError}>
                      {t('shelf.editNameRequired')}
                    </Text>
                  )}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('wishlist.categoryLabel')}
                  </Text>
                  <View style={styles.categoryWrap}>
                    {PRODUCT_CATEGORIES.map((cat) => {
                      const active = draftCategory === cat;
                      return (
                        <TouchableOpacity
                          key={cat}
                          activeOpacity={0.82}
                          onPress={() => setDraftCategory(cat)}
                          style={[
                            styles.catChip,
                            active && styles.catChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.catChipText,
                              active && styles.catChipTextActive,
                            ]}
                          >
                            {categoryLabel(t, cat)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.modalBtnRow}>
                  <TouchableOpacity
                    activeOpacity={0.82}
                    style={styles.modalCancelBtn}
                    onPress={closeEditModal}
                  >
                    <Text style={styles.modalCancelText}>
                      {t('common.cancel')}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.86}
                    style={styles.modalSaveBtn}
                    onPress={handleSaveEdit}
                  >
                    <Text style={styles.modalSaveText}>{t('common.save')}</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handleDeleteShelfItem}
                  style={styles.deleteShelfBtn}
                >
                  <Ionicons
                    name="trash-outline"
                    size={15}
                    color={COLORS.coralText}
                  />
                  <Text style={styles.deleteShelfBtnText}>
                    {t('result.removeLabel')}
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flexShrink: 1,
  },
  headline: {
    fontSize: 30,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontFamily: SERIF_FONT,
  },
  countPill: {
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  wishlistBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 13,
    paddingVertical: 8,
    ...SHADOW,
  },
  wishlistBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textOnDark,
  },
  wishlistBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.emeraldGlow,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  wishlistBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.forestBg,
  },
  summaryBanner: {
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  summaryText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  summaryWarn: {
    color: '#F79A84',
  },
  progressTrack: {
    flexDirection: 'row',
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: COLORS.forestTrack,
    gap: 2,
  },
  progressSegment: {
    height: '100%',
    borderRadius: 3,
  },
  filterTrack: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 4,
    marginBottom: SPACING.lg,
  },
  filterBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: RADIUS.lg,
  },
  filterBtnActive: {
    backgroundColor: COLORS.forestCard,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  filterLabelActive: {
    color: COLORS.textOnDark,
  },
  list: {
    gap: SPACING.md,
  },
  productCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: SPACING.md,
    ...SHADOW,
  },
  thumbWrap: {
    position: 'relative',
    width: 54,
    height: 54,
  },
  thumbBox: {
    width: 54,
    height: 54,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    backgroundColor: COLORS.neutralSoft,
  },
  thumbBoxStudio: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 3,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  scoreOverlayBadge: {
    position: 'absolute',
    bottom: -4,
    right: -5,
    minWidth: 24,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.cardWhite,
  },
  scoreOverlayText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  scoreSquare: {
    width: 50,
    height: 50,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingSquare: {
    width: 50,
    height: 50,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    backgroundColor: COLORS.neutralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreText: {
    fontSize: 17,
    fontWeight: '800',
  },
  cardMiddle: {
    flex: 1,
    gap: 3,
  },
  brandEyebrow: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: COLORS.emeraldText,
  },
  productName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 1,
  },
  categoryTag: {
    backgroundColor: COLORS.neutralSoft,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  categoryText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  timeText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  notePreview: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  cardRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  statusPill: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusPillNeutral: {
    backgroundColor: COLORS.neutralSoft,
  },
  statusPillDanger: {
    backgroundColor: COLORS.coralSoft,
  },
  statusPillCaution: {
    backgroundColor: COLORS.amberSoft,
  },
  statusPillSafe: {
    backgroundColor: COLORS.safeSoft,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  statusTextNeutral: {
    color: COLORS.textSecondary,
  },
  statusTextDanger: {
    color: COLORS.coralText,
  },
  statusTextCaution: {
    color: COLORS.amberText,
  },
  statusTextSafe: {
    color: COLORS.emeraldText,
  },
  viewScanText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  emptyCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  emptyBtn: {
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginTop: SPACING.xs,
  },
  emptyBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  editIconText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.backdrop,
  },
  modalBackdropPress: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.xl,
  },
  modalCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    maxHeight: '85%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    fontFamily: SERIF_FONT,
    marginBottom: SPACING.md,
  },
  fieldGroup: {
    gap: 6,
    marginBottom: SPACING.md,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: COLORS.textMuted,
  },
  modalInput: {
    backgroundColor: COLORS.creamBg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
    fontSize: 14.5,
    color: COLORS.textPrimary,
  },
  modalInputError: {
    borderColor: COLORS.coral,
  },
  fieldError: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.coralText,
  },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  catChip: {
    backgroundColor: COLORS.creamBg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  catChipActive: {
    backgroundColor: COLORS.forestCard,
    borderColor: COLORS.forestCard,
  },
  catChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  catChipTextActive: {
    color: COLORS.textOnDark,
    fontWeight: '700',
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: 4,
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
  modalSaveBtn: {
    flex: 1,
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalSaveText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  deleteShelfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: SPACING.md,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.coralSoft,
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
  },
  deleteShelfBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.coralText,
  },
});
