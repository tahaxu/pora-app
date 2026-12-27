import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
import { categoryLabel, useI18n } from '../i18n';
import type { MainTabParamList, RootStackParamList } from '../navigation/types';
import { generateRoutineWithProxy } from '../services/geminiService';
import { COLORS, RADIUS, SERIF_FONT, SHADOW, SPACING } from '../theme/theme';
import type { RoutineSlot, ShelfProduct } from '../types/inci';
import {
  classifyProductActives,
  detectRoutineConflicts,
} from '../utils/conflictEngine';
import {
  buildLocalSafeRoutine,
  enforceConflictFreeRoutine,
} from '../utils/routinePlanner';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Routine'>,
  NativeStackScreenProps<RootStackParamList>
>;

const SLOT_CONFIG: {
  key: RoutineSlot;
  icon: keyof typeof Ionicons.glyphMap;
  titleKey: 'routine.morning' | 'routine.noon' | 'routine.evening';
  hintKey: 'routine.morningHint' | 'routine.noonHint' | 'routine.eveningHint';
}[] = [
  {
    key: 'morning',
    icon: 'sunny-outline',
    titleKey: 'routine.morning',
    hintKey: 'routine.morningHint',
  },
  {
    key: 'noon',
    icon: 'partly-sunny-outline',
    titleKey: 'routine.noon',
    hintKey: 'routine.noonHint',
  },
  {
    key: 'evening',
    icon: 'moon-outline',
    titleKey: 'routine.evening',
    hintKey: 'routine.eveningHint',
  },
];

export const RoutineScreen: React.FC<Props> = ({ navigation }) => {
  const {
    shelf,
    routine,
    profile,
    isPro,
    dynamicIngredients,
    addToRoutine,
    removeFromRoutine,
    setRoutine,
  } = useApp();
  const { t, languageName } = useI18n();

  const [pickerSlot, setPickerSlot] = useState<RoutineSlot | null>(null);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [emptyShelfModal, setEmptyShelfModal] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiNotice, setAiNotice] = useState<{
    tone: 'success' | 'info';
    text: string;
  } | null>(null);

  const aiAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
      aiAbortRef.current = null;
    };
  }, []);

  const shelfById = useMemo(() => {
    const map = new Map<string, ShelfProduct>();
    for (const item of shelf) {
      map.set(item.id, item);
    }
    return map;
  }, [shelf]);

  const routineConflicts = useMemo(
    () => detectRoutineConflicts(routine, shelf, dynamicIngredients),
    [routine, shelf, dynamicIngredients]
  );

  const totalRoutineCount =
    routine.morning.length + routine.noon.length + routine.evening.length;

  const executeAiRoutineBuild = async () => {
    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;

    setConfirmOverwrite(false);
    setAiNotice(null);
    setIsGeneratingAi(true);

    try {
      const productsPayload = shelf.slice(0, 30).map((item) => ({
        id: item.id,
        name: item.name,
        brand: item.brand,
        category: item.category,
        actives: classifyProductActives(item, dynamicIngredients).map(
          (act) => act.displayName
        ),
      }));

      const res = await generateRoutineWithProxy({
        products: productsPayload,
        skinType: profile.skinType,
        concerns: profile.concerns,
        languageName,
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      if (res.ok) {
        const safe = enforceConflictFreeRoutine(
          {
            morning: res.morning,
            noon: res.noon,
            evening: res.evening,
          },
          shelf,
          dynamicIngredients
        );
        const total =
          safe.morning.length + safe.noon.length + safe.evening.length;
        if (total > 0) {
          setRoutine(safe);
          setAiNotice({
            tone: 'success',
            text: res.summary?.trim() || t('routine.aiSuccess'),
          });
          return;
        }
      }

      if (res.errorKind === 'aborted') return;

      // Resilient conflict-free local fallback when proxy is unconfigured/rate-limited/offline.
      const fallback = buildLocalSafeRoutine(shelf, profile, dynamicIngredients);
      setRoutine(fallback);
      setAiNotice({
        tone: 'info',
        text:
          res.errorKind === 'rate_limited'
            ? t('routine.aiFallbackRateLimited')
            : t('routine.aiFallbackLocal'),
      });
    } catch {
      if (controller.signal.aborted) return;
      const fallback = buildLocalSafeRoutine(shelf, profile, dynamicIngredients);
      setRoutine(fallback);
      setAiNotice({
        tone: 'info',
        text: t('routine.aiFallbackLocal'),
      });
    } finally {
      if (aiAbortRef.current === controller) {
        aiAbortRef.current = null;
        setIsGeneratingAi(false);
      }
    }
  };

  const handleAiButtonPress = () => {
    if (isGeneratingAi) return;
    if (!isPro) {
      navigation.navigate('Paywall', {
        mode: 'limit',
        limitSource: 'routine_ai',
      });
      return;
    }
    if (shelf.length === 0) {
      setEmptyShelfModal(true);
      return;
    }
    if (totalRoutineCount > 0) {
      setConfirmOverwrite(true);
      return;
    }
    void executeAiRoutineBuild();
  };

  const handleOpenProduct = (item: ShelfProduct) => {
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
    });
  };

  const activePickerIds = pickerSlot ? new Set(routine[pickerSlot]) : new Set<string>();
  const activePickerMeta = pickerSlot
    ? SLOT_CONFIG.find((s) => s.key === pickerSlot)
    : undefined;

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
          <View style={styles.headerText}>
            <Text style={styles.headline}>{t('routine.headline')}</Text>
            <Text style={styles.subtitle}>{t('routine.subtitle')}</Text>
          </View>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>
              {totalRoutineCount === 1
                ? t('shelf.productOne', { count: totalRoutineCount })
                : t('shelf.productMany', { count: totalRoutineCount })}
            </Text>
          </View>
        </View>

        {/* Routine Same-Slot Conflict Card (PRO clear, FREE blurred) */}
        <ConflictWarningCard
          conflicts={routineConflicts}
          isPro={isPro}
          context="routine"
          onUnlockPress={() =>
            navigation.navigate('Paywall', {
              mode: 'limit',
              limitSource: 'conflicts',
            })
          }
        />

        {/* AI Routine Builder Card (PRO) */}
        <View style={styles.aiCard}>
          <View style={styles.aiTopRow}>
            <View style={styles.aiIconWrap}>
              <Ionicons name="sparkles" size={18} color={COLORS.emeraldGlow} />
            </View>
            <View style={styles.aiTextCol}>
              <View style={styles.aiTitleRow}>
                <Text style={styles.aiTitle}>{t('routine.aiTitle')}</Text>
                <View style={styles.proBadge}>
                  {!isPro && (
                    <Ionicons
                      name="lock-closed"
                      size={10}
                      color={COLORS.emeraldGlow}
                    />
                  )}
                  <Text style={styles.proBadgeText}>PRO</Text>
                </View>
              </View>
              <Text style={styles.aiBody}>{t('routine.aiSubtitle')}</Text>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.86}
            disabled={isGeneratingAi}
            onPress={handleAiButtonPress}
            style={[styles.aiBtn, isGeneratingAi && styles.aiBtnDisabled]}
          >
            {isGeneratingAi ? (
              <>
                <ActivityIndicator size="small" color={COLORS.forestBg} />
                <Text style={styles.aiBtnText}>{t('routine.aiBuilding')}</Text>
              </>
            ) : (
              <>
                <Ionicons
                  name={isPro ? 'sparkles' : 'lock-closed'}
                  size={15}
                  color={COLORS.forestBg}
                />
                <Text style={styles.aiBtnText}>{t('routine.aiCta')}</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {aiNotice ? (
          <View
            style={[
              styles.noticeBanner,
              aiNotice.tone === 'success'
                ? styles.noticeSuccess
                : styles.noticeInfo,
            ]}
          >
            <Ionicons
              name={
                aiNotice.tone === 'success'
                  ? 'checkmark-circle'
                  : 'information-circle'
              }
              size={17}
              color={
                aiNotice.tone === 'success'
                  ? COLORS.emeraldText
                  : COLORS.amberText
              }
            />
            <Text
              style={[
                styles.noticeText,
                aiNotice.tone === 'success'
                  ? styles.noticeTextSuccess
                  : styles.noticeTextInfo,
              ]}
            >
              {aiNotice.text}
            </Text>
            <TouchableOpacity
              hitSlop={8}
              onPress={() => setAiNotice(null)}
              accessibilityLabel={t('common.close')}
            >
              <Ionicons
                name="close"
                size={16}
                color={
                  aiNotice.tone === 'success'
                    ? COLORS.emeraldText
                    : COLORS.amberText
                }
              />
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Morning / Noon / Evening Sections */}
        {SLOT_CONFIG.map((slot) => {
          const items = routine[slot.key]
            .map((id) => shelfById.get(id))
            .filter((item): item is ShelfProduct => Boolean(item));

          return (
            <View key={slot.key} style={styles.slotCard}>
              <View style={styles.slotHeader}>
                <View style={styles.slotTitleWrap}>
                  <View style={styles.slotIconCircle}>
                    <Ionicons
                      name={slot.icon}
                      size={18}
                      color={COLORS.forestCard}
                    />
                  </View>
                  <View>
                    <View style={styles.slotNameRow}>
                      <Text style={styles.slotTitle}>{t(slot.titleKey)}</Text>
                      <View style={styles.slotCount}>
                        <Text style={styles.slotCountText}>{items.length}</Text>
                      </View>
                    </View>
                    <Text style={styles.slotHint}>{t(slot.hintKey)}</Text>
                  </View>
                </View>

                <TouchableOpacity
                  activeOpacity={0.82}
                  onPress={() => setPickerSlot(slot.key)}
                  style={styles.addProductBtn}
                >
                  <Ionicons name="add" size={16} color={COLORS.emeraldText} />
                  <Text style={styles.addProductBtnText}>
                    {t('routine.addProduct')}
                  </Text>
                </TouchableOpacity>
              </View>

              {items.length > 0 ? (
                <View style={styles.slotList}>
                  {items.map((item, idx) => {
                    const thumbUri = item.officialImageUrl || item.photoUri;
                    return (
                      <View
                        key={`${slot.key}-${item.id}`}
                        style={[
                          styles.productRow,
                          idx > 0 && styles.productRowDivider,
                        ]}
                      >
                        <TouchableOpacity
                          activeOpacity={0.82}
                          onPress={() => handleOpenProduct(item)}
                          style={styles.productMain}
                        >
                          {thumbUri ? (
                            <Image
                              source={{ uri: thumbUri }}
                              style={styles.thumb}
                              resizeMode={
                                item.officialImageUrl ? 'contain' : 'cover'
                              }
                            />
                          ) : (
                            <View style={styles.thumbFallback}>
                              <Ionicons
                                name="flask-outline"
                                size={17}
                                color={COLORS.emeraldText}
                              />
                            </View>
                          )}
                          <View style={styles.productInfo}>
                            {item.brand ? (
                              <Text
                                style={styles.brandEyebrow}
                                numberOfLines={1}
                              >
                                {item.brand.toUpperCase()}
                              </Text>
                            ) : null}
                            <Text style={styles.productName} numberOfLines={1}>
                              {item.name}
                            </Text>
                            <Text style={styles.categoryMeta} numberOfLines={1}>
                              {categoryLabel(t, item.category)}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        <TouchableOpacity
                          accessibilityLabel={t('routine.removeProduct')}
                          hitSlop={8}
                          activeOpacity={0.78}
                          onPress={() => removeFromRoutine(slot.key, item.id)}
                          style={styles.removeBtn}
                        >
                          <Ionicons
                            name="close-circle-outline"
                            size={20}
                            color={COLORS.textMuted}
                          />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text style={styles.emptySlotText}>
                  {t('routine.emptySlot')}
                </Text>
              )}
            </View>
          );
        })}
      </ScrollView>

      {/* Add / Toggle Product From Shelf Modal */}
      <Modal
        visible={pickerSlot !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerSlot(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setPickerSlot(null)}
        >
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>
                {activePickerMeta
                  ? t('routine.pickerTitle', { slot: t(activePickerMeta.titleKey) })
                  : t('routine.addProduct')}
              </Text>
              <TouchableOpacity
                accessibilityLabel={t('common.close')}
                hitSlop={8}
                onPress={() => setPickerSlot(null)}
                style={styles.modalCloseIcon}
              >
                <Ionicons name="close" size={18} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            {shelf.length > 0 ? (
              <ScrollView
                style={styles.pickerScroll}
                showsVerticalScrollIndicator={false}
              >
                {shelf.map((item) => {
                  const selected = activePickerIds.has(item.id);
                  return (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.82}
                      onPress={() => {
                        if (!pickerSlot) return;
                        if (selected) {
                          removeFromRoutine(pickerSlot, item.id);
                        } else {
                          addToRoutine(pickerSlot, item.id);
                        }
                      }}
                      style={[
                        styles.pickerRow,
                        selected && styles.pickerRowSelected,
                      ]}
                    >
                      <View style={styles.pickerInfo}>
                        {item.brand ? (
                          <Text style={styles.brandEyebrow} numberOfLines={1}>
                            {item.brand.toUpperCase()}
                          </Text>
                        ) : null}
                        <Text style={styles.productName} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Text style={styles.categoryMeta}>
                          {categoryLabel(t, item.category)}
                        </Text>
                      </View>
                      <Ionicons
                        name={selected ? 'checkmark-circle' : 'add-circle-outline'}
                        size={22}
                        color={selected ? COLORS.emerald : COLORS.textMuted}
                      />
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : (
              <View style={styles.pickerEmpty}>
                <Ionicons
                  name="bookmark-outline"
                  size={28}
                  color={COLORS.textMuted}
                />
                <Text style={styles.pickerEmptyTitle}>
                  {t('routine.emptyShelfTitle')}
                </Text>
                <Text style={styles.pickerEmptyBody}>
                  {t('routine.emptyShelfBody')}
                </Text>
                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={() => {
                    setPickerSlot(null);
                    navigation.navigate('Scan');
                  }}
                  style={styles.modalPrimaryBtn}
                >
                  <Text style={styles.modalPrimaryText}>
                    {t('shelf.goToScan')}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity
              activeOpacity={0.86}
              onPress={() => setPickerSlot(null)}
              style={styles.modalDoneBtn}
            >
              <Text style={styles.modalDoneText}>{t('common.done')}</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Overwrite Confirmation Modal */}
      <Modal
        visible={confirmOverwrite}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmOverwrite(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setConfirmOverwrite(false)}
        >
          <Pressable style={styles.confirmCard} onPress={() => undefined}>
            <Text style={styles.modalTitle}>
              {t('routine.overwriteTitle')}
            </Text>
            <Text style={styles.confirmBody}>
              {t('routine.overwriteBody')}
            </Text>
            <View style={styles.confirmBtnRow}>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => setConfirmOverwrite(false)}
                style={styles.confirmCancelBtn}
              >
                <Text style={styles.confirmCancelText}>
                  {t('common.cancel')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.86}
                onPress={() => void executeAiRoutineBuild()}
                style={styles.confirmOkBtn}
              >
                <Text style={styles.modalDoneText}>
                  {t('routine.overwriteConfirm')}
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Empty Shelf Notice Modal for AI Routine */}
      <Modal
        visible={emptyShelfModal}
        transparent
        animationType="fade"
        onRequestClose={() => setEmptyShelfModal(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setEmptyShelfModal(false)}
        >
          <Pressable style={styles.confirmCard} onPress={() => undefined}>
            <Text style={styles.modalTitle}>
              {t('routine.emptyShelfTitle')}
            </Text>
            <Text style={styles.confirmBody}>
              {t('routine.emptyShelfBody')}
            </Text>
            <View style={styles.confirmBtnRow}>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => setEmptyShelfModal(false)}
                style={styles.confirmCancelBtn}
              >
                <Text style={styles.confirmCancelText}>
                  {t('common.cancel')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.86}
                onPress={() => {
                  setEmptyShelfModal(false);
                  navigation.navigate('Scan');
                }}
                style={styles.confirmOkBtn}
              >
                <Text style={styles.modalDoneText}>{t('shelf.goToScan')}</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  headerText: {
    flex: 1,
  },
  headline: {
    fontSize: 30,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontFamily: SERIF_FONT,
  },
  subtitle: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    fontWeight: '500',
    marginTop: 2,
  },
  countPill: {
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  countPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  aiCard: {
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    gap: SPACING.md,
    ...SHADOW,
  },
  aiTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
  },
  aiIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.forestSurface,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiTextCol: {
    flex: 1,
    gap: 3,
  },
  aiTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  aiTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textOnDark,
  },
  proBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.forestSurface,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  proBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: COLORS.emeraldGlow,
  },
  aiBody: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textOnDarkMuted,
  },
  aiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.emeraldGlow,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
  },
  aiBtnDisabled: {
    opacity: 0.78,
  },
  aiBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.forestBg,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  noticeSuccess: {
    backgroundColor: COLORS.safeSoft,
    borderColor: COLORS.safeBorder,
  },
  noticeInfo: {
    backgroundColor: COLORS.amberSoft,
    borderColor: COLORS.amberBorder,
  },
  noticeText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '600',
  },
  noticeTextSuccess: {
    color: COLORS.emeraldText,
  },
  noticeTextInfo: {
    color: COLORS.amberText,
  },
  slotCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: SPACING.lg,
    gap: SPACING.md,
    ...SHADOW,
  },
  slotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  slotTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  slotIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.creamBg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  slotTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  slotCount: {
    backgroundColor: COLORS.neutralSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  slotCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  slotHint: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  addProductBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.safeBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  addProductBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  slotList: {
    gap: SPACING.sm,
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  productRowDivider: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    paddingTop: SPACING.sm,
  },
  productMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  thumb: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.neutralSoft,
  },
  thumbFallback: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productInfo: {
    flex: 1,
    gap: 1,
  },
  brandEyebrow: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: COLORS.emeraldText,
  },
  productName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  categoryMeta: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  removeBtn: {
    padding: 4,
  },
  emptySlotText: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    fontStyle: 'italic',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.backdrop,
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xl,
  },
  modalCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    maxHeight: '80%',
    gap: SPACING.md,
    ...SHADOW,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  modalTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    fontFamily: SERIF_FONT,
  },
  modalCloseIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.neutralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerScroll: {
    maxHeight: 320,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingVertical: 11,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    backgroundColor: COLORS.creamBg,
    marginBottom: SPACING.sm,
  },
  pickerRowSelected: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.safeSoft,
  },
  pickerInfo: {
    flex: 1,
    gap: 1,
  },
  pickerEmpty: {
    alignItems: 'center',
    paddingVertical: SPACING.lg,
    gap: SPACING.sm,
  },
  pickerEmptyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  pickerEmptyBody: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  modalPrimaryBtn: {
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginTop: 4,
  },
  modalPrimaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  modalDoneBtn: {
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalDoneText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  confirmCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    gap: SPACING.md,
    ...SHADOW,
  },
  confirmBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  confirmBtnRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  confirmCancelBtn: {
    flex: 1,
    backgroundColor: COLORS.neutralSoft,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  confirmOkBtn: {
    flex: 1,
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
});
