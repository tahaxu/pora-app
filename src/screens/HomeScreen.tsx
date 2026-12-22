import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSkinProfile } from '../context/SkinProfileContext';
import { DEFAULT_SAMPLE_PRODUCT, SAMPLE_PRODUCTS } from '../data/samples';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, RADIUS, SERIF_FONT, SPACING } from '../theme/theme';
import type { AnalyzedIngredient, SampleProduct } from '../types/inci';
import { analyzeIngredients, parseIngredientList } from '../utils/analyzer';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;
type InputMode = 'scan' | 'paste';

export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { profile } = useSkinProfile();

  const [mode, setMode] = useState<InputMode>('scan');
  const [selectedSampleId, setSelectedSampleId] = useState<string>(
    DEFAULT_SAMPLE_PRODUCT.id
  );
  const [productName, setProductName] = useState<string>(
    DEFAULT_SAMPLE_PRODUCT.name
  );
  const [productMeta, setProductMeta] = useState<string>(
    DEFAULT_SAMPLE_PRODUCT.meta
  );
  const [rawIngredients, setRawIngredients] = useState<string>(
    DEFAULT_SAMPLE_PRODUCT.rawIngredients
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [labelCardHeight, setLabelCardHeight] = useState<number>(196);

  // Pure React Native animated scan line (no native plugins needed).
  const scanProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (mode !== 'scan') return;

    scanProgress.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanProgress, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(scanProgress, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    loop.start();

    return () => {
      loop.stop();
    };
  }, [mode, scanProgress]);

  const scanLineTranslateY = scanProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [12, Math.max(24, labelCardHeight - 16)],
  });

  const parsedCount = useMemo(
    () => parseIngredientList(rawIngredients).length,
    [rawIngredients]
  );

  const previewAnalysis = useMemo(
    () =>
      analyzeIngredients({
        productName,
        productMeta,
        rawText: rawIngredients,
        profile,
      }),
    [productName, productMeta, rawIngredients, profile]
  );

  const handleSelectSample = (sample: SampleProduct) => {
    setSelectedSampleId(sample.id);
    setProductName(sample.name);
    setProductMeta(sample.meta);
    setRawIngredients(sample.rawIngredients);
    setValidationError(null);
  };

  const handleResetSample = () => {
    handleSelectSample(DEFAULT_SAMPLE_PRODUCT);
  };

  const handleClear = () => {
    setRawIngredients('');
    setSelectedSampleId('');
    setValidationError(null);
  };

  const handleAnalyze = () => {
    if (parsedCount === 0) {
      setValidationError(
        'Please paste at least one ingredient or pick a sample product before analyzing.'
      );
      if (mode === 'scan') {
        setMode('paste');
      }
      return;
    }

    setValidationError(null);
    navigation.navigate('Result', {
      productName: productName.trim() || 'Scanned Product',
      productMeta: productMeta.trim() || `${parsedCount} ingredients`,
      rawIngredients,
    });
  };

  const renderIngredientToken = (
    item: AnalyzedIngredient,
    index: number,
    total: number
  ) => {
    const isLast = index === total - 1;
    const suffix = isLast ? '.' : ',';

    let pillStyle: StyleProp<ViewStyle> = styles.tokenPlain;
    let textStyle: StyleProp<TextStyle> = styles.tokenPlainText;

    if (item.status === 'pore_clogger' || item.status === 'irritant') {
      pillStyle = styles.tokenDanger;
      textStyle = styles.tokenDangerText;
    } else if (item.status === 'fungal_trigger') {
      pillStyle = styles.tokenWarning;
      textStyle = styles.tokenWarningText;
    } else if (item.isBeneficialHighlight) {
      pillStyle = styles.tokenBeneficial;
      textStyle = styles.tokenBeneficialText;
    }

    return (
      <View key={`${item.rawName}-${index}`} style={styles.tokenGroup}>
        <View style={pillStyle}>
          <Text style={textStyle}>{item.rawName}</Text>
        </View>
        <Text style={styles.tokenPunctuation}>{suffix}</Text>
      </View>
    );
  };

  const triggerCount = previewAnalysis.watchOut.length;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.flex}>
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={styles.headerRow}>
              <View style={styles.headerLeft}>
                <View style={styles.brandBadge}>
                  <View style={styles.brandIconCircle}>
                    <Ionicons name="leaf" size={12} color={COLORS.forestBg} />
                  </View>
                  <Text style={styles.brandText}>Pora • Clinical INCI AI</Text>
                </View>
                <Text style={styles.headline}>Scan{'\n'}Ingredients</Text>
              </View>

              <View style={styles.counterPill}>
                <Text style={styles.counterLine}>
                  <Text style={styles.counterDot}>• </Text>
                  {parsedCount} {parsedCount === 1 ? 'ingredient' : 'ingredients'}
                </Text>
                <Text style={styles.counterSubLine}>detected</Text>
              </View>
            </View>

            {/* Segmented Mode Switcher */}
            <View style={styles.switcherTrack}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setMode('scan');
                  setValidationError(null);
                }}
                style={[
                  styles.switcherTab,
                  mode === 'scan' && styles.switcherTabActive,
                ]}
              >
                <Ionicons
                  name="camera-outline"
                  size={16}
                  color={
                    mode === 'scan'
                      ? COLORS.textOnDark
                      : COLORS.textOnDarkMuted
                  }
                />
                <Text
                  style={[
                    styles.switcherLabel,
                    mode === 'scan' && styles.switcherLabelActive,
                  ]}
                >
                  Scan label
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setMode('paste');
                  setValidationError(null);
                }}
                style={[
                  styles.switcherTab,
                  mode === 'paste' && styles.switcherTabActive,
                ]}
              >
                <Ionicons
                  name="document-text-outline"
                  size={16}
                  color={
                    mode === 'paste'
                      ? COLORS.textOnDark
                      : COLORS.textOnDarkMuted
                  }
                />
                <Text
                  style={[
                    styles.switcherLabel,
                    mode === 'paste' && styles.switcherLabelActive,
                  ]}
                >
                  Paste manually
                </Text>
              </TouchableOpacity>
            </View>

            {mode === 'scan' ? (
              <>
                {/* Simulated Auto-OCR Viewfinder */}
                <View style={styles.viewfinderCard}>
                  <View style={styles.viewfinderTopRow}>
                    <Text style={styles.viewfinderPrompt}>
                      Frame the ingredient list
                    </Text>
                    <View style={styles.autoOcrBadge}>
                      <Text style={styles.autoOcrText}>Auto-OCR</Text>
                    </View>
                  </View>

                  <View style={styles.frameArea}>
                    <View style={[styles.corner, styles.cornerTL]} />
                    <View style={[styles.corner, styles.cornerTR]} />
                    <View style={[styles.corner, styles.cornerBL]} />
                    <View style={[styles.corner, styles.cornerBR]} />

                    <View
                      style={styles.labelCard}
                      onLayout={(e) => {
                        const h = e.nativeEvent.layout.height;
                        if (h > 40) setLabelCardHeight(h);
                      }}
                    >
                      <View style={styles.labelHeader}>
                        <Text style={styles.labelProductName} numberOfLines={1}>
                          {productName.trim() || 'Custom Product'}
                        </Text>
                        <Text style={styles.labelProductMeta} numberOfLines={1}>
                          {productMeta.trim() || `${parsedCount} items`}
                        </Text>
                      </View>

                      <View style={styles.labelDivider} />

                      {previewAnalysis.ingredients.length > 0 ? (
                        <View style={styles.tokensWrap}>
                          <Text style={styles.ingredientsPrefix}>
                            INGREDIENTS:{' '}
                          </Text>
                          {previewAnalysis.ingredients.map((item, idx) =>
                            renderIngredientToken(
                              item,
                              idx,
                              previewAnalysis.ingredients.length
                            )
                          )}
                        </View>
                      ) : (
                        <Text style={styles.emptyPreviewText}>
                          No ingredients loaded. Select a sample chip below or
                          switch to Paste manually.
                        </Text>
                      )}

                      {/* Animated horizontal OCR scan bar */}
                      <Animated.View
                        pointerEvents="none"
                        style={[
                          styles.scanLine,
                          { transform: [{ translateY: scanLineTranslateY }] },
                        ]}
                      />
                    </View>
                  </View>

                  <View style={styles.viewfinderFooter}>
                    <Text style={styles.viewfinderCaption}>
                      {triggerCount > 0
                        ? `${triggerCount} potential ${triggerCount === 1 ? 'trigger' : 'triggers'} highlighted in real time`
                        : parsedCount > 0
                          ? '0 triggers detected • Looks skin-safe'
                          : 'Waiting for ingredient list...'}
                    </Text>

                    <View style={styles.legendMiniRow}>
                      <View style={styles.legendMiniItem}>
                        <View
                          style={[
                            styles.legendMiniDot,
                            { backgroundColor: COLORS.coral },
                          ]}
                        />
                        <Text style={styles.legendMiniText}>Pore clogger</Text>
                      </View>
                      <View style={styles.legendMiniItem}>
                        <View
                          style={[
                            styles.legendMiniDot,
                            { backgroundColor: COLORS.amber },
                          ]}
                        />
                        <Text style={styles.legendMiniText}>Fungal trigger</Text>
                      </View>
                      <View style={styles.legendMiniItem}>
                        <View
                          style={[
                            styles.legendMiniDot,
                            { backgroundColor: COLORS.emeraldGlow },
                          ]}
                        />
                        <Text style={styles.legendMiniText}>Key active</Text>
                      </View>
                    </View>
                  </View>
                </View>

                {/* Sample Product Switcher */}
                <View style={styles.samplesSection}>
                  <Text style={styles.samplesLabel}>TRY A SAMPLE LABEL</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.samplesScroll}
                  >
                    {SAMPLE_PRODUCTS.map((sample) => {
                      const active = selectedSampleId === sample.id;
                      return (
                        <TouchableOpacity
                          key={sample.id}
                          activeOpacity={0.85}
                          onPress={() => handleSelectSample(sample)}
                          style={[
                            styles.sampleChip,
                            active && styles.sampleChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.sampleChipText,
                              active && styles.sampleChipTextActive,
                            ]}
                          >
                            {sample.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              </>
            ) : (
              /* Paste Manually Mode */
              <View style={styles.pasteCard}>
                <Text style={styles.pasteFieldLabel}>PRODUCT NAME</Text>
                <TextInput
                  value={productName}
                  onChangeText={(text) => {
                    setProductName(text);
                    if (text !== DEFAULT_SAMPLE_PRODUCT.name) {
                      setSelectedSampleId('');
                    }
                  }}
                  placeholder="Product name (e.g. Daily Moisturizer)"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.nameInput}
                  returnKeyType="next"
                />

                <View style={styles.pasteHeaderRow}>
                  <Text style={styles.pasteFieldLabel}>
                    PASTE INCI INGREDIENT LIST
                  </Text>
                  <View style={styles.pasteActionsRow}>
                    <TouchableOpacity
                      onPress={handleResetSample}
                      hitSlop={8}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.resetLink}>Reset sample</Text>
                    </TouchableOpacity>
                    <Text style={styles.actionDivider}>•</Text>
                    <TouchableOpacity
                      onPress={handleClear}
                      hitSlop={8}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.clearLink}>Clear</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <TextInput
                  value={rawIngredients}
                  onChangeText={(text) => {
                    setRawIngredients(text);
                    setSelectedSampleId('');
                    if (validationError && parseIngredientList(text).length > 0) {
                      setValidationError(null);
                    }
                  }}
                  multiline
                  textAlignVertical="top"
                  placeholder="Paste INCI ingredients separated by commas, e.g. Aqua, Glycerin, Niacinamide, Isopropyl Myristate..."
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.inciInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <Text style={styles.pasteTip}>
                  Tip: Copy ingredients directly from Sephora, Ulta, or brand
                  websites.
                </Text>
              </View>
            )}

            {validationError && (
              <View style={styles.errorBanner}>
                <Ionicons
                  name="alert-circle-outline"
                  size={17}
                  color={COLORS.coralSoft}
                />
                <Text style={styles.errorText}>{validationError}</Text>
              </View>
            )}
          </ScrollView>

          {/* Bottom Sticky CTA */}
          <View style={styles.ctaContainer}>
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={handleAnalyze}
              style={styles.analyzeBtn}
            >
              <Ionicons name="sparkles" size={18} color={COLORS.textOnDark} />
              <Text style={styles.analyzeBtnText}>Analyze Ingredients</Text>
            </TouchableOpacity>
            <Text style={styles.ctaCaption}>
              Expo Go Ready • Simulated OCR & Live INCI Engine
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.forestBg,
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.md,
    marginBottom: SPACING.lg,
  },
  headerLeft: {
    flex: 1,
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: COLORS.forestSurface,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.pill,
    paddingLeft: 5,
    paddingRight: 11,
    paddingVertical: 4,
    marginBottom: SPACING.sm,
  },
  brandIconCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.emeraldGlow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textOnDark,
  },
  headline: {
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '700',
    color: COLORS.textOnDark,
    fontFamily: SERIF_FONT,
    letterSpacing: -0.4,
  },
  counterPill: {
    backgroundColor: COLORS.forestSurface,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.xl,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 34,
    alignItems: 'flex-start',
  },
  counterLine: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  counterDot: {
    color: COLORS.emeraldGlow,
  },
  counterSubLine: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textOnDarkMuted,
    marginLeft: 10,
  },
  switcherTrack: {
    flexDirection: 'row',
    backgroundColor: COLORS.forestViewfinder,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.pill,
    padding: 4,
    marginBottom: SPACING.lg,
  },
  switcherTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: RADIUS.pill,
  },
  switcherTabActive: {
    backgroundColor: COLORS.emerald,
  },
  switcherLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textOnDarkMuted,
  },
  switcherLabelActive: {
    color: COLORS.textOnDark,
    fontWeight: '700',
  },
  viewfinderCard: {
    backgroundColor: COLORS.forestViewfinder,
    borderRadius: RADIUS.xxl,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    padding: SPACING.lg,
  },
  viewfinderTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  viewfinderPrompt: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textOnDarkMuted,
  },
  autoOcrBadge: {
    backgroundColor: COLORS.forestSurface,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  autoOcrText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  frameArea: {
    position: 'relative',
    paddingVertical: SPACING.md,
    paddingHorizontal: 6,
  },
  corner: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderColor: COLORS.emeraldGlow,
    opacity: 0.72,
  },
  cornerTL: {
    top: 4,
    left: 0,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderTopLeftRadius: 6,
  },
  cornerTR: {
    top: 4,
    right: 0,
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderTopRightRadius: 6,
  },
  cornerBL: {
    bottom: 4,
    left: 0,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderBottomLeftRadius: 6,
  },
  cornerBR: {
    bottom: 4,
    right: 0,
    borderBottomWidth: 2,
    borderRightWidth: 2,
    borderBottomRightRadius: 6,
  },
  labelCard: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: COLORS.labelBg,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: '#56B892',
    padding: SPACING.lg,
  },
  labelHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  labelProductName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  labelProductMeta: {
    fontSize: 11.5,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  labelDivider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
    marginVertical: SPACING.sm,
  },
  tokensWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    rowGap: 5,
  },
  ingredientsPrefix: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: 0.2,
  },
  tokenGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 3,
  },
  tokenPlain: {
    paddingHorizontal: 1,
    paddingVertical: 1,
  },
  tokenPlainText: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  tokenDanger: {
    backgroundColor: COLORS.coralSoft,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  tokenDangerText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '700',
    color: COLORS.coralText,
  },
  tokenWarning: {
    backgroundColor: COLORS.amberSoft,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  tokenWarningText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '700',
    color: COLORS.amberText,
  },
  tokenBeneficial: {
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  tokenBeneficialText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  tokenPunctuation: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginLeft: 1,
  },
  emptyPreviewText: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textMuted,
    fontStyle: 'italic',
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 2,
    backgroundColor: COLORS.emeraldGlow,
    opacity: 0.55,
  },
  viewfinderFooter: {
    marginTop: SPACING.md,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  viewfinderCaption: {
    fontSize: 12.5,
    fontWeight: '500',
    color: COLORS.textOnDarkMuted,
    textAlign: 'center',
  },
  legendMiniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  legendMiniItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendMiniDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  legendMiniText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textOnDarkMuted,
  },
  samplesSection: {
    marginTop: SPACING.lg,
  },
  samplesLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: COLORS.textOnDarkMuted,
    marginBottom: SPACING.sm,
  },
  samplesScroll: {
    gap: SPACING.sm,
    paddingRight: SPACING.sm,
  },
  sampleChip: {
    backgroundColor: COLORS.forestSurface,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  sampleChipActive: {
    backgroundColor: COLORS.labelBg,
    borderColor: COLORS.labelBg,
  },
  sampleChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textOnDark,
  },
  sampleChipTextActive: {
    color: COLORS.forestBg,
    fontWeight: '700',
  },
  pasteCard: {
    backgroundColor: COLORS.cardTint,
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  pasteFieldLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: COLORS.emeraldText,
    marginBottom: 6,
  },
  nameInput: {
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  pasteHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  pasteActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  resetLink: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  actionDivider: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  clearLink: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.coralText,
  },
  inciInput: {
    minHeight: 196,
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    fontSize: 14,
    lineHeight: 22,
    color: COLORS.textPrimary,
  },
  pasteTip: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
    marginTop: SPACING.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: SPACING.md,
    backgroundColor: 'rgba(228, 94, 62, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(228, 94, 62, 0.5)',
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#FFD7CD',
    lineHeight: 18,
  },
  ctaContainer: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
    backgroundColor: COLORS.forestBg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.forestBorder,
  },
  analyzeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: COLORS.emerald,
    borderRadius: RADIUS.xl,
    paddingVertical: 16,
  },
  analyzeBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textOnDark,
    letterSpacing: 0.2,
  },
  ctaCaption: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textOnDarkMuted,
    textAlign: 'center',
    marginTop: 8,
  },
});
