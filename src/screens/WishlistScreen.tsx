import React, { useState } from 'react';
import {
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
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp } from '../context/AppContext';
import { categoryLabel, useI18n } from '../i18n';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, RADIUS, SERIF_FONT, SHADOW, SPACING } from '../theme/theme';
import { PRODUCT_CATEGORIES, type WishlistItem } from '../types/inci';

type Props = NativeStackScreenProps<RootStackParamList, 'Wishlist'>;

export const WishlistScreen: React.FC<Props> = ({ navigation }) => {
  const {
    wishlist,
    addWishlistItem,
    updateWishlistItem,
    removeWishlistItem,
    moveWishlistToShelf,
  } = useApp();
  const { t } = useI18n();

  const [formVisible, setFormVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<WishlistItem | null>(null);
  const [draftBrand, setDraftBrand] = useState('');
  const [draftName, setDraftName] = useState('');
  const [draftCategory, setDraftCategory] = useState<string>('Serum');
  const [draftNotes, setDraftNotes] = useState('');
  const [brandError, setBrandError] = useState(false);
  const [nameError, setNameError] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<WishlistItem | null>(null);
  const [duplicateInfo, setDuplicateInfo] = useState<{
    title: string;
    body: string;
  } | null>(null);
  const [movedBanner, setMovedBanner] = useState<string | null>(null);

  const openAddModal = () => {
    setEditingItem(null);
    setDraftBrand('');
    setDraftName('');
    setDraftCategory('Serum');
    setDraftNotes('');
    setBrandError(false);
    setNameError(false);
    setFormVisible(true);
  };

  const openEditModal = (item: WishlistItem) => {
    setEditingItem(item);
    setDraftBrand(item.brand);
    setDraftName(item.name);
    setDraftCategory(item.category || 'Skincare');
    setDraftNotes(item.notes ?? '');
    setBrandError(false);
    setNameError(false);
    setFormVisible(true);
  };

  const closeForm = () => {
    setFormVisible(false);
    setEditingItem(null);
    setBrandError(false);
    setNameError(false);
  };

  const handleSaveForm = () => {
    const cleanBrand = draftBrand.trim();
    const cleanName = draftName.trim();
    const missingBrand = !cleanBrand;
    const missingName = !cleanName;
    setBrandError(missingBrand);
    setNameError(missingName);
    if (missingBrand || missingName) return;

    const payload = {
      brand: cleanBrand,
      name: cleanName,
      category: draftCategory,
      notes: draftNotes.trim() || undefined,
    };

    if (editingItem) {
      updateWishlistItem(editingItem.id, payload);
    } else {
      addWishlistItem(payload);
    }
    closeForm();
  };

  const handleMoveToShelf = (item: WishlistItem) => {
    const res = moveWishlistToShelf(item.id);
    if (!res.ok) {
      if (res.reason === 'duplicate') {
        setDuplicateInfo({
          title: t('wishlist.duplicateTitle'),
          body: t('wishlist.duplicateBody', {
            name: `${item.brand} ${item.name}`,
          }),
        });
      }
      return;
    }
    setMovedBanner(
      t('wishlist.movedBanner', { name: `${item.brand} ${item.name}` })
    );
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    removeWishlistItem(deleteTarget.id);
    setDeleteTarget(null);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="dark" />

      {/* Header */}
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
          <Text style={styles.headline}>{t('wishlist.headline')}</Text>
          <Text style={styles.subtitle}>{t('wishlist.subtitle')}</Text>
        </View>
        <TouchableOpacity
          accessibilityLabel={t('wishlist.addBtn')}
          activeOpacity={0.86}
          onPress={openAddModal}
          style={styles.addCircleBtn}
        >
          <Ionicons name="add" size={22} color={COLORS.textOnDark} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {movedBanner ? (
          <View style={styles.movedBanner}>
            <View style={styles.movedBannerLeft}>
              <Ionicons
                name="checkmark-circle"
                size={18}
                color={COLORS.emerald}
              />
              <Text style={styles.movedBannerText}>{movedBanner}</Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => {
                setMovedBanner(null);
                navigation.navigate('MainTabs', { screen: 'Shelf' });
              }}
              style={styles.movedBannerBtn}
            >
              <Text style={styles.movedBannerBtnText}>
                {t('wishlist.goToShelf')}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {wishlist.length > 0 ? (
          <View style={styles.list}>
            {wishlist.map((item) => (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.iconBox}>
                    <Ionicons
                      name="heart-outline"
                      size={20}
                      color={COLORS.emeraldText}
                    />
                  </View>
                  <View style={styles.cardInfo}>
                    <Text style={styles.brandEyebrow} numberOfLines={1}>
                      {item.brand.toUpperCase()}
                    </Text>
                    <Text style={styles.productName} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <View style={styles.categoryTag}>
                      <Text style={styles.categoryText}>
                        {categoryLabel(t, item.category)}
                      </Text>
                    </View>
                  </View>
                </View>

                {item.notes ? (
                  <Text style={styles.notesText}>{item.notes}</Text>
                ) : null}

                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    activeOpacity={0.86}
                    onPress={() => handleMoveToShelf(item)}
                    style={styles.moveBtn}
                  >
                    <Ionicons
                      name="bookmark-outline"
                      size={15}
                      color={COLORS.textOnDark}
                    />
                    <Text style={styles.moveBtnText}>
                      {t('wishlist.moveToShelf')}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    accessibilityLabel={t('common.edit')}
                    activeOpacity={0.8}
                    onPress={() => openEditModal(item)}
                    style={styles.secondaryIconBtn}
                  >
                    <Ionicons
                      name="pencil-outline"
                      size={16}
                      color={COLORS.emeraldText}
                    />
                  </TouchableOpacity>

                  <TouchableOpacity
                    accessibilityLabel={t('wishlist.deleteBtn')}
                    activeOpacity={0.8}
                    onPress={() => setDeleteTarget(item)}
                    style={styles.deleteIconBtn}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={16}
                      color={COLORS.coralText}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name="heart-outline"
                size={28}
                color={COLORS.emeraldText}
              />
            </View>
            <Text style={styles.emptyTitle}>{t('wishlist.emptyTitle')}</Text>
            <Text style={styles.emptyBody}>{t('wishlist.emptyBody')}</Text>
            <TouchableOpacity
              activeOpacity={0.86}
              onPress={openAddModal}
              style={styles.emptyBtn}
            >
              <Ionicons name="add" size={17} color={COLORS.textOnDark} />
              <Text style={styles.emptyBtnText}>{t('wishlist.addBtn')}</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Add / Edit Wishlist Modal */}
      <Modal
        visible={formVisible}
        transparent
        animationType="fade"
        onRequestClose={closeForm}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable style={styles.modalBackdropPress} onPress={closeForm}>
            <Pressable style={styles.modalCard} onPress={() => undefined}>
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                <Text style={styles.modalTitle}>
                  {editingItem
                    ? t('wishlist.editModalTitle')
                    : t('wishlist.addModalTitle')}
                </Text>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('wishlist.brandLabel')}
                  </Text>
                  <TextInput
                    value={draftBrand}
                    onChangeText={(text) => {
                      setDraftBrand(text);
                      if (brandError && text.trim()) setBrandError(false);
                    }}
                    placeholder={t('scan.brandPlaceholder')}
                    placeholderTextColor={COLORS.textMuted}
                    style={[
                      styles.modalInput,
                      brandError && styles.modalInputError,
                    ]}
                  />
                  {brandError && (
                    <Text style={styles.fieldError}>
                      {t('wishlist.brandRequired')}
                    </Text>
                  )}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('wishlist.nameLabel')}
                  </Text>
                  <TextInput
                    value={draftName}
                    onChangeText={(text) => {
                      setDraftName(text);
                      if (nameError && text.trim()) setNameError(false);
                    }}
                    placeholder={t('scan.productPlaceholder')}
                    placeholderTextColor={COLORS.textMuted}
                    style={[
                      styles.modalInput,
                      nameError && styles.modalInputError,
                    ]}
                  />
                  {nameError && (
                    <Text style={styles.fieldError}>
                      {t('wishlist.nameRequired')}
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

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('wishlist.notesLabel')}
                  </Text>
                  <TextInput
                    value={draftNotes}
                    onChangeText={setDraftNotes}
                    placeholder={t('wishlist.notesPlaceholder')}
                    placeholderTextColor={COLORS.textMuted}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                    style={[styles.modalInput, styles.notesInput]}
                  />
                </View>

                <View style={styles.modalBtnRow}>
                  <TouchableOpacity
                    activeOpacity={0.82}
                    style={styles.modalCancelBtn}
                    onPress={closeForm}
                  >
                    <Text style={styles.modalCancelText}>
                      {t('common.cancel')}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.86}
                    style={styles.modalSaveBtn}
                    onPress={handleSaveForm}
                  >
                    <Text style={styles.modalSaveText}>{t('common.save')}</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        visible={deleteTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteTarget(null)}
      >
        <Pressable
          style={styles.confirmBackdrop}
          onPress={() => setDeleteTarget(null)}
        >
          <Pressable style={styles.confirmCard} onPress={() => undefined}>
            <Text style={styles.modalTitle}>{t('wishlist.deleteTitle')}</Text>
            <Text style={styles.confirmBody}>
              {t('wishlist.deleteBody', {
                name: deleteTarget
                  ? `${deleteTarget.brand} ${deleteTarget.name}`
                  : '',
              })}
            </Text>
            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                activeOpacity={0.82}
                style={styles.modalCancelBtn}
                onPress={() => setDeleteTarget(null)}
              >
                <Text style={styles.modalCancelText}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.86}
                style={styles.modalDangerBtn}
                onPress={handleConfirmDelete}
              >
                <Text style={styles.modalSaveText}>
                  {t('wishlist.deleteBtn')}
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Duplicate Notice Modal */}
      <Modal
        visible={duplicateInfo !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDuplicateInfo(null)}
      >
        <Pressable
          style={styles.confirmBackdrop}
          onPress={() => setDuplicateInfo(null)}
        >
          <Pressable style={styles.confirmCard} onPress={() => undefined}>
            <Text style={styles.modalTitle}>{duplicateInfo?.title}</Text>
            <Text style={styles.confirmBody}>{duplicateInfo?.body}</Text>
            <TouchableOpacity
              activeOpacity={0.86}
              style={styles.modalSaveBtn}
              onPress={() => setDuplicateInfo(null)}
            >
              <Text style={styles.modalSaveText}>{t('common.gotIt')}</Text>
            </TouchableOpacity>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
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
  addCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.forestCard,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW,
  },
  topCenter: {
    flex: 1,
  },
  headline: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontFamily: SERIF_FONT,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.xxxl,
    gap: SPACING.md,
  },
  movedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    backgroundColor: COLORS.safeSoft,
    borderWidth: 1,
    borderColor: COLORS.safeBorder,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  movedBannerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  movedBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  movedBannerBtn: {
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  movedBannerBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  list: {
    gap: SPACING.md,
  },
  card: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: SPACING.lg,
    gap: SPACING.md,
    ...SHADOW,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.safeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: {
    flex: 1,
    gap: 3,
  },
  brandEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: COLORS.emeraldText,
  },
  productName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  categoryTag: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.neutralSoft,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 2,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  notesText: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    backgroundColor: COLORS.creamBg,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  moveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.md,
    paddingVertical: 11,
    paddingHorizontal: SPACING.md,
  },
  moveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  secondaryIconBtn: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.safeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteIconBtn: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.coralSoft,
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
    alignItems: 'center',
    justifyContent: 'center',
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
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 18,
    paddingVertical: 11,
    marginTop: SPACING.xs,
  },
  emptyBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.backdrop,
  },
  modalBackdropPress: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xl,
  },
  modalCard: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    maxHeight: '88%',
    ...SHADOW,
  },
  modalTitle: {
    fontSize: 19,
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
    letterSpacing: 0.6,
    color: COLORS.textSecondary,
  },
  modalInput: {
    backgroundColor: COLORS.creamBg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  notesInput: {
    minHeight: 74,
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
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  catChipActive: {
    backgroundColor: COLORS.forestCard,
    borderColor: COLORS.forestCard,
  },
  catChipText: {
    fontSize: 12,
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
    marginTop: SPACING.xs,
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
  modalDangerBtn: {
    flex: 1,
    backgroundColor: COLORS.coral,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalSaveText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  confirmBackdrop: {
    flex: 1,
    backgroundColor: COLORS.backdrop,
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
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
});
