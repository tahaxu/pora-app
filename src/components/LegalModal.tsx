import React, { useEffect, useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LEGAL_URLS } from '../constants/legal';
import { useI18n } from '../i18n';
import { COLORS, RADIUS, SERIF_FONT, SPACING } from '../theme/theme';

export type LegalTab = 'privacy' | 'terms';

interface LegalModalProps {
  visible: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  visible,
  initialTab = 'privacy',
  onClose,
}) => {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    if (visible) {
      setActiveTab(initialTab ?? 'privacy');
    }
  }, [visible, initialTab]);

  const handleOpenUrl = (url: string) => {
    Linking.openURL(url).catch(() => undefined);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => undefined}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>{t('legal.title')}</Text>
            <TouchableOpacity
              accessibilityLabel={t('common.close')}
              onPress={onClose}
              style={styles.closeIconBtn}
              hitSlop={8}
            >
              <Ionicons name="close" size={18} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          <View style={styles.tabTrack}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setActiveTab('privacy')}
              style={[
                styles.tabBtn,
                activeTab === 'privacy' && styles.tabBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'privacy' && styles.tabTextActive,
                ]}
                numberOfLines={1}
              >
                {t('legal.privacyTab')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setActiveTab('terms')}
              style={[
                styles.tabBtn,
                activeTab === 'terms' && styles.tabBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'terms' && styles.tabTextActive,
                ]}
                numberOfLines={1}
              >
                {t('legal.termsTab')}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {activeTab === 'privacy' ? (
              <>
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    {t('legal.privacyStorageTitle')}
                  </Text>
                  <Text style={styles.sectionBody}>
                    {t('legal.privacyStorageBody')}
                  </Text>
                </View>

                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    {t('legal.privacyCameraTitle')}
                  </Text>
                  <Text style={styles.sectionBody}>
                    {t('legal.privacyCameraBody')}
                  </Text>
                </View>

                <TouchableOpacity
                  activeOpacity={0.82}
                  style={styles.linkBtn}
                  onPress={() => handleOpenUrl(LEGAL_URLS.privacyPolicy)}
                >
                  <Ionicons
                    name="open-outline"
                    size={16}
                    color={COLORS.emeraldText}
                  />
                  <Text style={styles.linkBtnText}>
                    {t('legal.privacyLinkBtn')}
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    {t('legal.termsUseTitle')}
                  </Text>
                  <Text style={styles.sectionBody}>
                    {t('legal.termsUseBody')}
                  </Text>
                </View>

                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    {t('legal.termsSubTitle')}
                  </Text>
                  <Text style={styles.sectionBody}>
                    {t('legal.termsSubBody')}
                  </Text>
                </View>

                <TouchableOpacity
                  activeOpacity={0.82}
                  style={styles.linkBtn}
                  onPress={() => handleOpenUrl(LEGAL_URLS.termsOfUse)}
                >
                  <Ionicons
                    name="open-outline"
                    size={16}
                    color={COLORS.emeraldText}
                  />
                  <Text style={styles.linkBtnText}>
                    {t('legal.termsLinkBtn')}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>

          <TouchableOpacity
            activeOpacity={0.86}
            style={styles.closeBtn}
            onPress={onClose}
          >
            <Text style={styles.closeBtnText}>{t('common.close')}</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.backdrop,
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xl,
  },
  card: {
    backgroundColor: COLORS.cardWhite,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    maxHeight: '85%',
    gap: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  title: {
    flex: 1,
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary,
    fontFamily: SERIF_FONT,
  },
  closeIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.neutralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabTrack: {
    flexDirection: 'row',
    backgroundColor: COLORS.creamBg,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtnActive: {
    backgroundColor: COLORS.forestCard,
  },
  tabText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.textOnDark,
  },
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    gap: SPACING.md,
    paddingBottom: SPACING.xs,
  },
  section: {
    gap: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sectionBody: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.safeBorder,
    borderRadius: RADIUS.md,
    paddingVertical: 11,
    paddingHorizontal: SPACING.md,
    marginTop: 2,
  },
  linkBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  closeBtn: {
    backgroundColor: COLORS.forestCard,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  closeBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
});
