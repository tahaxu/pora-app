import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused, type CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FREE_SCAN_LIMIT, useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { primeIngredientTranslationCache } from '../i18n/ingredientTranslation';
import type { MainTabParamList, RootStackParamList } from '../navigation/types';
import {
  inferCategory,
  lookupOfficialProductPhoto,
} from '../services/productLookup';
import {
  extractIngredientsFromPhoto,
  prepareIngredientsForAnalysis,
} from '../services/productScanner';
import { COLORS, RADIUS, SERIF_FONT, SPACING } from '../theme/theme';
import type { ScanMatchSource } from '../types/inci';
import { parseIngredientList } from '../utils/analyzer';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Scan'>,
  NativeStackScreenProps<RootStackParamList>
>;

type InputMode = 'scan' | 'paste';

export const ScanScreen: React.FC<Props> = ({ navigation, route }) => {
  const isFocused = useIsFocused();
  const {
    saveToShelf,
    aiProxyConfigured,
    dynamicIngredients,
    mergeDynamicIngredients,
    isPro,
    freeScansRemaining,
    canScan,
    incrementFreeScansUsed,
  } = useApp();
  const { t, language, languageName } = useI18n();

  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const extractAbortRef = useRef<AbortController | null>(null);
  const analyzeAbortRef = useRef<AbortController | null>(null);

  const [mode, setMode] = useState<InputMode>('scan');
  const [facing, setFacing] = useState<CameraType>('back');
  const [torchOn, setTorchOn] = useState(false);
  const [cameraAvailable, setCameraAvailable] = useState<boolean>(
    Platform.OS !== 'web'
  );
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);

  const [capturedPhotoUri, setCapturedPhotoUri] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStage, setScanStage] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeStage, setAnalyzeStage] = useState<string>('');

  const [brandName, setBrandName] = useState<string>('');
  const [productName, setProductName] = useState<string>('');
  const [rawIngredients, setRawIngredients] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [frameHeight, setFrameHeight] = useState<number>(280);

  // Check web camera availability safely without throwing on insecure/headless browsers.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let mounted = true;
    (async () => {
      try {
        const available = await CameraView.isAvailableAsync();
        if (mounted) setCameraAvailable(available);
      } catch {
        if (mounted) setCameraAvailable(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Subtle horizontal scan beam animation inside live camera viewfinder.
  const scanProgress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (mode !== 'scan' || capturedPhotoUri) return;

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
  }, [mode, capturedPhotoUri, scanProgress]);

  const scanLineTranslateY = scanProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [12, Math.max(24, frameHeight - 20)],
  });

  const parsedCount = useMemo(
    () => parseIngredientList(rawIngredients).length,
    [rawIngredients]
  );

  const abortPendingRequests = () => {
    extractAbortRef.current?.abort();
    extractAbortRef.current = null;
    analyzeAbortRef.current?.abort();
    analyzeAbortRef.current = null;
  };

  useEffect(() => {
    return () => {
      abortPendingRequests();
    };
  }, []);

  const resetAt = route.params?.resetAt;
  const prefillBrand = route.params?.prefillBrand;
  const prefillName = route.params?.prefillName;
  const prefillCategory = route.params?.prefillCategory;
  const prefillShelfId = route.params?.prefillShelfId;

  useEffect(() => {
    if (!resetAt) return;
    abortPendingRequests();
    setCapturedPhotoUri(null);
    setBrandName(prefillBrand ?? '');
    setProductName(prefillName ?? '');
    setRawIngredients('');
    setErrorMessage(null);
    setCameraError(null);
    setMode('scan');
    setIsScanning(false);
    setScanStage('');
    setIsAnalyzing(false);
    setAnalyzeStage('');
  }, [resetAt, prefillBrand, prefillName]);

  const openLimitPaywall = () => {
    navigation.navigate('Paywall', { mode: 'limit', limitSource: 'scan' });
  };

  const runIngredientExtraction = async (input: {
    uri: string;
    base64?: string | null;
    mimeType?: string | null;
  }) => {
    extractAbortRef.current?.abort();
    const controller = new AbortController();
    extractAbortRef.current = controller;

    setCapturedPhotoUri(input.uri);
    setTorchOn(false);
    setMode('scan');
    setRawIngredients('');
    setErrorMessage(null);
    setIsScanning(true);
    setScanStage(t('scan.stagePreparing'));

    try {
      const outcome = await extractIngredientsFromPhoto({
        uri: input.uri,
        base64: input.base64 ?? undefined,
        mimeType: input.mimeType ?? undefined,
        signal: controller.signal,
        onStage: () => setScanStage(t('scan.promptReading')),
      });

      if (controller.signal.aborted || outcome.errorCode === 'aborted') {
        return;
      }

      if (!outcome.ok) {
        setRawIngredients('');
        const msg =
          outcome.errorCode === 'unclear_image'
            ? t('scan.errorUnclearImage')
            : outcome.errorCode === 'rate_limited'
              ? t('errors.aiRateLimited')
              : outcome.errorCode === 'ai_not_configured'
                ? t('errors.aiNotConfigured')
                : outcome.errorCode === 'ai_auth'
                  ? t('errors.aiAuth')
                  : outcome.errorCode === 'network'
                    ? t('errors.network')
                    : outcome.errorCode === 'ai_unavailable'
                      ? t('errors.aiUnavailable')
                      : t('scan.errorNoIngredients');
        setErrorMessage(msg);
        return;
      }

      setRawIngredients(outcome.ingredientsText);
    } catch {
      if (controller.signal.aborted) return;
      setRawIngredients('');
      setErrorMessage(t('scan.errorProcessImage'));
    } finally {
      if (extractAbortRef.current === controller) {
        extractAbortRef.current = null;
        setIsScanning(false);
        setScanStage('');
      }
    }
  };

  const handleRequestCamera = async () => {
    if (!canScan) {
      openLimitPaywall();
      return;
    }
    if (
      permission &&
      !permission.granted &&
      !permission.canAskAgain &&
      Platform.OS !== 'web'
    ) {
      Linking.openSettings().catch(() => undefined);
      return;
    }
    setCameraError(null);
    try {
      const response = await requestPermission();
      if (!response.granted) {
        setCameraError(t('scan.errorCameraDenied'));
      }
    } catch {
      setCameraError(t('scan.errorCameraAccess'));
    }
  };

  const handleTakePhoto = async () => {
    if (!canScan) {
      openLimitPaywall();
      return;
    }
    if (!cameraRef.current || isCapturing || isScanning || isAnalyzing) return;
    setIsCapturing(true);
    setCameraError(null);
    try {
      const picture = await cameraRef.current.takePictureAsync({
        quality: 0.85,
        base64: true,
      });
      if (picture?.uri) {
        await runIngredientExtraction({
          uri: picture.uri,
          base64: picture.base64,
          mimeType: 'image/jpeg',
        });
      }
    } catch {
      setCameraError(t('scan.errorCapture'));
    } finally {
      setIsCapturing(false);
    }
  };

  const handlePickFromGallery = async () => {
    if (!canScan) {
      openLimitPaywall();
      return;
    }
    if (isScanning || isAnalyzing) return;
    setCameraError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
        base64: true,
      });
      const asset = !result.canceled ? result.assets[0] : undefined;
      if (asset?.uri) {
        await runIngredientExtraction({
          uri: asset.uri,
          base64: asset.base64,
          mimeType: asset.mimeType,
        });
      }
    } catch {
      setCameraError(t('scan.errorGallery'));
    }
  };

  const handleRetake = () => {
    extractAbortRef.current?.abort();
    extractAbortRef.current = null;
    setCapturedPhotoUri(null);
    setIsScanning(false);
    setScanStage('');
    setCameraError(null);
    setRawIngredients('');
    setErrorMessage(null);
  };

  const handleClearPaste = () => {
    analyzeAbortRef.current?.abort();
    analyzeAbortRef.current = null;
    setIsAnalyzing(false);
    setAnalyzeStage('');
    setBrandName('');
    setProductName('');
    setRawIngredients('');
    setErrorMessage(null);
  };

  const handleAnalyze = async () => {
    if (!canScan) {
      openLimitPaywall();
      return;
    }
    if (isScanning || isAnalyzing) return;

    analyzeAbortRef.current?.abort();
    const controller = new AbortController();
    analyzeAbortRef.current = controller;

    setErrorMessage(null);
    setIsAnalyzing(true);
    setAnalyzeStage(t('scan.stageChecking'));

    try {
      // 1. Validate every ingredient and enrich unknowns so ResultScreen has ZERO "Unlisted" items.
      const prep = await prepareIngredientsForAnalysis({
        rawText: rawIngredients,
        existingDynamicRecords: dynamicIngredients,
        languageName,
        signal: controller.signal,
        onStage: () => setAnalyzeStage(t('scan.ctaVerifying')),
      });

      if (controller.signal.aborted || prep.errorCode === 'aborted') {
        return;
      }

      if (!prep.ok) {
        const msg =
          prep.errorCode === 'empty'
            ? t('scan.errorEmptyList')
            : prep.errorCode === 'invalid_names'
              ? t('scan.errorUnrecognized', {
                  names: (prep.invalidNames ?? []).join(', '),
                })
              : prep.errorCode === 'invalid_tokens' ||
                  prep.errorCode === 'no_valid_after_noise'
                ? t('scan.errorInvalidList')
                : prep.errorCode === 'rate_limited'
                  ? t('errors.aiRateLimited')
                  : prep.errorCode === 'ai_not_configured'
                    ? t('errors.aiNotConfigured')
                    : prep.errorCode === 'ai_auth'
                      ? t('errors.aiAuth')
                      : prep.errorCode === 'network'
                        ? t('errors.network')
                        : prep.errorCode === 'ai_unavailable'
                          ? t('errors.aiUnavailable')
                          : t('scan.errorAnalysisFailed');
        setErrorMessage(msg);
        return;
      }

      if (prep.newRecords.length > 0) {
        mergeDynamicIngredients(prep.newRecords);
        if (language !== 'en') {
          primeIngredientTranslationCache(prep.newRecords, language);
        }
      }

      const trimmedBrand = brandName.trim();
      const trimmedName = productName.trim();

      // 2. Lookup official product photo ONLY if user explicitly entered brand/product name.
      let officialImageUrl: string | undefined;
      let matchSource: ScanMatchSource = 'manual';

      if (trimmedBrand || trimmedName) {
        setAnalyzeStage(t('scan.stageFindingPhoto'));
        officialImageUrl = await lookupOfficialProductPhoto(
          trimmedBrand,
          trimmedName
        );
        if (controller.signal.aborted) return;
        if (officialImageUrl) {
          matchSource = 'user_photo_lookup';
        }
      }

      const finalRawIngredients = prep.cleanedRawText || rawIngredients;
      const finalCount = parseIngredientList(finalRawIngredients).length;

      const finalName =
        trimmedName || trimmedBrand || t('scan.defaultProductName');
      const finalBrand = trimmedBrand || undefined;
      const finalCategory =
        prefillCategory || inferCategory(`${finalBrand || ''} ${finalName}`);
      const finalMeta = `${finalCount} ${finalCount === 1 ? 'ingredient' : 'ingredients'}`;

      const saved = saveToShelf({
        id: prefillShelfId,
        name: finalName,
        brand: finalBrand,
        category: finalCategory,
        meta: finalMeta,
        rawIngredients: finalRawIngredients,
        photoUri: capturedPhotoUri ?? undefined,
        officialImageUrl,
        matchSource,
      });

      if (!isPro) {
        incrementFreeScansUsed();
      }

      if (prefillShelfId) {
        navigation.setParams({
          prefillBrand: undefined,
          prefillName: undefined,
          prefillCategory: undefined,
          prefillShelfId: undefined,
        });
      }

      navigation.navigate('Result', {
        productName: saved.name,
        brand: saved.brand,
        productMeta: saved.meta,
        category: saved.category,
        rawIngredients: saved.rawIngredients,
        photoUri: saved.photoUri,
        officialImageUrl: saved.officialImageUrl,
        matchSource: saved.matchSource,
        shelfItemId: saved.id,
        initialRecords: prep.newRecords,
      });
    } catch {
      if (controller.signal.aborted) return;
      setErrorMessage(t('scan.errorAnalysisFailed'));
    } finally {
      if (analyzeAbortRef.current === controller) {
        analyzeAbortRef.current = null;
        setIsAnalyzing(false);
        setAnalyzeStage('');
      }
    }
  };

  const canShowLiveCamera =
    isFocused &&
    mode === 'scan' &&
    !capturedPhotoUri &&
    Boolean(permission?.granted) &&
    cameraAvailable &&
    !cameraError;

  const busy = isScanning || isAnalyzing;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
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
                  <Text style={styles.brandText}>
                    {t('scan.brandTag')}
                  </Text>
                </View>
                <Text style={styles.headline}>{t('scan.headline')}</Text>
              </View>

              <View style={styles.counterPill}>
                <Text style={styles.counterLine}>
                  <Text style={styles.counterDot}>• </Text>
                  {parsedCount === 1
                    ? t('scan.countOne', { count: parsedCount })
                    : t('scan.countMany', { count: parsedCount })}
                </Text>
                <Text style={styles.counterSubLine}>{t('scan.detected')}</Text>
              </View>
            </View>

            {/* Free Scan Quota Banner */}
            {!isPro && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={openLimitPaywall}
                style={[
                  styles.quotaBanner,
                  !canScan && styles.quotaBannerExhausted,
                ]}
              >
                <View style={styles.quotaLeft}>
                  <Ionicons
                    name={canScan ? 'sparkles-outline' : 'lock-closed-outline'}
                    size={14}
                    color={canScan ? COLORS.emeraldGlow : '#F79A84'}
                  />
                  <Text
                    style={[
                      styles.quotaText,
                      !canScan && styles.quotaTextExhausted,
                    ]}
                    numberOfLines={2}
                  >
                    {canScan
                      ? t('scan.freeScansLeft', {
                          remaining: freeScansRemaining,
                          limit: FREE_SCAN_LIMIT,
                        })
                      : t('scan.freeScansExhausted', {
                          limit: FREE_SCAN_LIMIT,
                        })}
                  </Text>
                </View>
                <View
                  style={[
                    styles.upgradeMiniPill,
                    !canScan && styles.upgradeMiniPillUrgent,
                  ]}
                >
                  <Text style={styles.upgradeMiniText}>
                    {t('scan.upgradePill')}
                  </Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Segmented Mode Switcher */}
            <View style={styles.switcherTrack}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setMode('scan');
                  setErrorMessage(null);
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
                  {t('scan.tabScan')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setMode('paste');
                  setErrorMessage(null);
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
                  {t('scan.tabPaste')}
                </Text>
              </TouchableOpacity>
            </View>

            {mode === 'scan' ? (
              <View style={styles.viewfinderCard}>
                <View style={styles.viewfinderTopRow}>
                  <Text style={styles.viewfinderPrompt}>
                    {isScanning
                      ? scanStage || t('scan.promptReading')
                      : capturedPhotoUri
                        ? t('scan.promptReview')
                        : t('scan.promptPoint')}
                  </Text>

                  {capturedPhotoUri && !isScanning && (
                    <TouchableOpacity
                      activeOpacity={0.82}
                      onPress={handleRetake}
                      style={styles.retakeBadge}
                    >
                      <Ionicons
                        name="refresh-outline"
                        size={12}
                        color={COLORS.emeraldGlow}
                      />
                      <Text style={styles.retakeBadgeText}>{t('scan.retake')}</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {capturedPhotoUri ? (
                  <View style={styles.capturedWrap}>
                    {isScanning ? (
                      <View style={styles.scanningFrame}>
                        <Image
                          source={{ uri: capturedPhotoUri }}
                          style={styles.capturedImageDim}
                          resizeMode="cover"
                        />
                        <View style={styles.scanningOverlay}>
                          <ActivityIndicator
                            size="large"
                            color={COLORS.emeraldGlow}
                          />
                          <Text style={styles.scanningTitle}>
                            {scanStage || t('scan.promptReading')}
                          </Text>
                          <Text style={styles.scanningSub}>
                            {t('scan.scanningSub')}
                          </Text>
                        </View>
                      </View>
                    ) : (
                      <>
                        <View style={styles.capturedImageFrame}>
                          <Image
                            source={{ uri: capturedPhotoUri }}
                            style={styles.capturedImage}
                            resizeMode="cover"
                          />
                          <View style={styles.capturedBadge}>
                            <Ionicons
                              name="camera"
                              size={13}
                              color={COLORS.emeraldGlow}
                            />
                            <Text style={styles.capturedBadgeText}>
                              {t('scan.capturedPhoto')}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.capturedActionsRow}>
                          <TouchableOpacity
                            activeOpacity={0.84}
                            onPress={handleRetake}
                            style={styles.secondaryDarkBtn}
                          >
                            <Ionicons
                              name="camera-outline"
                              size={15}
                              color={COLORS.textOnDark}
                            />
                            <Text style={styles.secondaryDarkBtnText}>
                              {t('scan.retake')}
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            activeOpacity={0.84}
                            onPress={handlePickFromGallery}
                            style={styles.secondaryDarkBtn}
                          >
                            <Ionicons
                              name="images-outline"
                              size={15}
                              color={COLORS.textOnDark}
                            />
                            <Text style={styles.secondaryDarkBtnText}>
                              {t('scan.gallery')}
                            </Text>
                          </TouchableOpacity>
                        </View>

                        <View style={styles.capturedDetailsCard}>
                          <View style={styles.detailsTwoCol}>
                            <View style={styles.detailsColHalf}>
                              <Text style={styles.pasteFieldLabel}>
                                {t('scan.brandOptional')}
                              </Text>
                              <TextInput
                                value={brandName}
                                onChangeText={setBrandName}
                                placeholder={t('scan.brandPlaceholder')}
                                placeholderTextColor={COLORS.textMuted}
                                style={styles.compactNameInput}
                              />
                            </View>
                            <View style={styles.detailsColMain}>
                              <Text style={styles.pasteFieldLabel}>
                                {t('scan.productOptional')}
                              </Text>
                              <TextInput
                                value={productName}
                                onChangeText={setProductName}
                                placeholder={t('scan.productPlaceholder')}
                                placeholderTextColor={COLORS.textMuted}
                                style={styles.compactNameInput}
                              />
                            </View>
                          </View>
                          <Text style={styles.optionalHint}>
                            {t('scan.optionalHint')}
                          </Text>

                          <View style={styles.pasteHeaderRow}>
                            <Text style={styles.pasteFieldLabel}>
                              {t('scan.extractedLabel', { count: parsedCount })}
                            </Text>
                            {rawIngredients.length > 0 && (
                              <TouchableOpacity
                                onPress={() => {
                                  setRawIngredients('');
                                  setErrorMessage(null);
                                }}
                                hitSlop={8}
                              >
                                <Text style={styles.clearLink}>{t('common.clear')}</Text>
                              </TouchableOpacity>
                            )}
                          </View>

                          <TextInput
                            value={rawIngredients}
                            onChangeText={(text) => {
                              setRawIngredients(text);
                              if (errorMessage) setErrorMessage(null);
                            }}
                            multiline
                            textAlignVertical="top"
                            placeholder={t('scan.extractedPlaceholder')}
                            placeholderTextColor={COLORS.textMuted}
                            style={styles.compactInciInput}
                            autoCapitalize="none"
                            autoCorrect={false}
                          />
                        </View>
                      </>
                    )}
                  </View>
                ) : canShowLiveCamera ? (
                  <View style={styles.cameraStage}>
                    <View
                      style={styles.cameraFrame}
                      onLayout={(e) => {
                        const h = e.nativeEvent.layout.height;
                        if (h > 80) setFrameHeight(h);
                      }}
                    >
                      <CameraView
                        ref={cameraRef}
                        style={styles.cameraPreview}
                        facing={facing}
                        enableTorch={Platform.OS !== 'web' ? torchOn : false}
                        onMountError={(event) => {
                          setCameraError(
                            event?.message ||
                              t('scan.cameraStartFailed')
                          );
                        }}
                      />

                      <View pointerEvents="none" style={styles.cameraOverlay}>
                        <View style={[styles.corner, styles.cornerTL]} />
                        <View style={[styles.corner, styles.cornerTR]} />
                        <View style={[styles.corner, styles.cornerBL]} />
                        <View style={[styles.corner, styles.cornerBR]} />

                        <Animated.View
                          style={[
                            styles.scanLine,
                            {
                              transform: [{ translateY: scanLineTranslateY }],
                            },
                          ]}
                        />
                      </View>

                      <View style={styles.cameraTopControls}>
                        {Platform.OS !== 'web' ? (
                          <TouchableOpacity
                            accessibilityLabel={t('scan.a11yTorch')}
                            activeOpacity={0.82}
                            onPress={() => setTorchOn((prev) => !prev)}
                            style={[
                              styles.camControlBtn,
                              torchOn && styles.camControlBtnActive,
                            ]}
                          >
                            <Ionicons
                              name={torchOn ? 'flash' : 'flash-outline'}
                              size={18}
                              color={
                                torchOn ? COLORS.forestBg : COLORS.textOnDark
                              }
                            />
                          </TouchableOpacity>
                        ) : (
                          <View />
                        )}

                        <TouchableOpacity
                          accessibilityLabel={t('scan.a11yFlip')}
                          activeOpacity={0.82}
                          onPress={() =>
                            setFacing((prev) =>
                              prev === 'back' ? 'front' : 'back'
                            )
                          }
                          style={styles.camControlBtn}
                        >
                          <Ionicons
                            name="camera-reverse-outline"
                            size={19}
                            color={COLORS.textOnDark}
                          />
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Shutter Bar */}
                    <View style={styles.shutterBar}>
                      <TouchableOpacity
                        accessibilityLabel={t('scan.a11yGallery')}
                        activeOpacity={0.84}
                        onPress={handlePickFromGallery}
                        style={styles.shutterSideBtn}
                      >
                        <Ionicons
                          name="images-outline"
                          size={21}
                          color={COLORS.textOnDark}
                        />
                        <Text style={styles.shutterSideLabel}>{t('scan.gallery')}</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        accessibilityLabel={t('scan.a11yCapture')}
                        activeOpacity={0.84}
                        onPress={handleTakePhoto}
                        disabled={isCapturing}
                        style={styles.shutterOuter}
                      >
                        <View style={styles.shutterInner}>
                          {isCapturing ? (
                            <ActivityIndicator
                              size="small"
                              color={COLORS.forestBg}
                            />
                          ) : (
                            <Ionicons
                              name="camera"
                              size={24}
                              color={COLORS.forestBg}
                            />
                          )}
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        accessibilityLabel={t('scan.a11yPaste')}
                        activeOpacity={0.84}
                        onPress={() => {
                          setMode('paste');
                          setErrorMessage(null);
                        }}
                        style={styles.shutterSideBtn}
                      >
                        <Ionicons
                          name="document-text-outline"
                          size={21}
                          color={COLORS.emeraldGlow}
                        />
                        <Text style={styles.shutterSideLabel}>{t('scan.paste')}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View style={styles.permissionCard}>
                    <View style={styles.permissionIconCircle}>
                      <Ionicons
                        name="camera-outline"
                        size={32}
                        color={COLORS.emeraldGlow}
                      />
                    </View>
                    <Text style={styles.permissionTitle}>
                      {!cameraAvailable
                        ? t('scan.cameraUnavailableBrowser')
                        : cameraError
                          ? t('scan.cameraUnavailable')
                          : t('scan.cameraTitle')}
                    </Text>
                    <Text style={styles.permissionBody}>
                      {cameraError
                        ? cameraError
                        : !cameraAvailable
                          ? t('scan.cameraBodyBrowser')
                          : t('scan.cameraBody')}
                    </Text>

                    <View style={styles.permissionButtons}>
                      {cameraAvailable && (
                        <TouchableOpacity
                          activeOpacity={0.86}
                          onPress={handleRequestCamera}
                          style={styles.permissionPrimaryBtn}
                        >
                          <Ionicons
                            name="camera"
                            size={16}
                            color={COLORS.textOnDark}
                          />
                          <Text style={styles.permissionPrimaryText}>
                            {t('scan.openCamera')}
                          </Text>
                        </TouchableOpacity>
                      )}

                      <TouchableOpacity
                        activeOpacity={0.86}
                        onPress={handlePickFromGallery}
                        style={styles.permissionSecondaryBtn}
                      >
                        <Ionicons
                          name="images-outline"
                          size={16}
                          color={COLORS.textOnDark}
                        />
                        <Text style={styles.permissionSecondaryText}>
                          {t('scan.pickGallery')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                <View style={styles.viewfinderFooter}>
                  <Text style={styles.viewfinderCaption}>
                    {aiProxyConfigured
                      ? t('scan.footerActive')
                      : t('scan.footerMissingKey')}
                  </Text>
                </View>
              </View>
            ) : (
              /* Paste Manually Mode */
              <View style={styles.pasteCard}>
                <View style={styles.detailsTwoCol}>
                  <View style={styles.detailsColHalf}>
                    <Text style={styles.pasteFieldLabel}>{t('scan.brandOptional')}</Text>
                    <TextInput
                      value={brandName}
                      onChangeText={setBrandName}
                      placeholder={t('scan.brandPlaceholder')}
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.nameInput}
                    />
                  </View>
                  <View style={styles.detailsColMain}>
                    <Text style={styles.pasteFieldLabel}>
                      {t('scan.productOptional')}
                    </Text>
                    <TextInput
                      value={productName}
                      onChangeText={setProductName}
                      placeholder={t('scan.productPlaceholder')}
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.nameInput}
                    />
                  </View>
                </View>
                <Text style={styles.optionalHint}>
                  {t('scan.optionalHint')}
                </Text>

                <View style={styles.pasteHeaderRow}>
                  <Text style={styles.pasteFieldLabel}>
                    {t('scan.pasteLabel')}
                  </Text>
                  <TouchableOpacity
                    onPress={handleClearPaste}
                    hitSlop={8}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.clearLink}>{t('common.clear')}</Text>
                  </TouchableOpacity>
                </View>

                <TextInput
                  value={rawIngredients}
                  onChangeText={(text) => {
                    setRawIngredients(text);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  multiline
                  textAlignVertical="top"
                  placeholder={t('scan.pastePlaceholder')}
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.inciInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <Text style={styles.pasteTip}>
                  {t('scan.pasteTip')}
                </Text>
              </View>
            )}

            {errorMessage && (
              <View style={styles.errorBanner}>
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color="#FFB8A8"
                />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            )}
          </ScrollView>

          {/* Bottom Analyze CTA */}
          <View style={styles.ctaContainer}>
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={handleAnalyze}
              disabled={busy}
              style={[styles.analyzeBtn, busy && styles.analyzeBtnDisabled]}
            >
              {busy ? (
                <ActivityIndicator size="small" color={COLORS.textOnDark} />
              ) : (
                <Ionicons
                  name={!canScan ? 'lock-closed' : 'sparkles'}
                  size={18}
                  color={COLORS.textOnDark}
                />
              )}
              <Text style={styles.analyzeBtnText}>
                {isScanning
                  ? t('scan.ctaReading')
                  : isAnalyzing
                    ? analyzeStage || t('scan.ctaVerifying')
                    : !canScan
                      ? t('scan.ctaUnlockPro')
                      : t('scan.ctaAnalyze')}
              </Text>
            </TouchableOpacity>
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
    paddingBottom: SPACING.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.md,
    marginBottom: SPACING.md,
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
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textOnDark,
  },
  headline: {
    fontSize: 32,
    lineHeight: 36,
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
    paddingHorizontal: 13,
    paddingVertical: 8,
    marginTop: 32,
    alignItems: 'flex-start',
  },
  counterLine: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  counterDot: {
    color: COLORS.emeraldGlow,
  },
  counterSubLine: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textOnDarkMuted,
    marginLeft: 10,
  },
  quotaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    backgroundColor: COLORS.forestSurface,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    marginBottom: SPACING.md,
  },
  quotaBannerExhausted: {
    backgroundColor: 'rgba(228, 94, 62, 0.14)',
    borderColor: 'rgba(228, 94, 62, 0.45)',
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
    fontWeight: '600',
    color: COLORS.textOnDark,
  },
  quotaTextExhausted: {
    color: '#FFD0C4',
  },
  upgradeMiniPill: {
    backgroundColor: COLORS.emerald,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  upgradeMiniPillUrgent: {
    backgroundColor: COLORS.coral,
  },
  upgradeMiniText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textOnDark,
  },
  switcherTrack: {
    flexDirection: 'row',
    backgroundColor: COLORS.forestViewfinder,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.pill,
    padding: 4,
    marginBottom: SPACING.md,
  },
  switcherTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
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
    padding: SPACING.md,
  },
  viewfinderTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  viewfinderPrompt: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textOnDarkMuted,
  },
  retakeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.forestSurface,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  retakeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  cameraStage: {
    gap: SPACING.md,
  },
  cameraFrame: {
    position: 'relative',
    height: 330,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    backgroundColor: '#05140E',
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
  },
  cameraPreview: {
    width: '100%',
    height: '100%',
  },
  cameraOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    margin: 16,
  },
  corner: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderColor: COLORS.emeraldGlow,
    opacity: 0.9,
  },
  cornerTL: {
    top: 4,
    left: 0,
    borderTopWidth: 2.5,
    borderLeftWidth: 2.5,
    borderTopLeftRadius: 6,
  },
  cornerTR: {
    top: 4,
    right: 0,
    borderTopWidth: 2.5,
    borderRightWidth: 2.5,
    borderTopRightRadius: 6,
  },
  cornerBL: {
    bottom: 4,
    left: 0,
    borderBottomWidth: 2.5,
    borderLeftWidth: 2.5,
    borderBottomLeftRadius: 6,
  },
  cornerBR: {
    bottom: 4,
    right: 0,
    borderBottomWidth: 2.5,
    borderRightWidth: 2.5,
    borderBottomRightRadius: 6,
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 2,
    backgroundColor: COLORS.emeraldGlow,
    opacity: 0.72,
  },
  cameraTopControls: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  camControlBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(10, 36, 27, 0.74)',
    borderWidth: 1,
    borderColor: 'rgba(159, 194, 179, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  camControlBtnActive: {
    backgroundColor: COLORS.emeraldGlow,
    borderColor: COLORS.emeraldGlow,
  },
  shutterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 4,
  },
  shutterSideBtn: {
    alignItems: 'center',
    gap: 3,
    minWidth: 68,
    paddingVertical: 6,
  },
  shutterSideLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textOnDarkMuted,
  },
  shutterOuter: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    borderColor: COLORS.emeraldGlow,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(67, 186, 141, 0.14)',
  },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.labelBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionCard: {
    backgroundColor: COLORS.forestSurface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    paddingVertical: SPACING.xxxl,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  permissionIconCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: COLORS.forestTrack,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  permissionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textOnDark,
    textAlign: 'center',
  },
  permissionBody: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textOnDarkMuted,
    textAlign: 'center',
    marginBottom: 6,
  },
  permissionButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  permissionPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.emerald,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  permissionPrimaryText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  permissionSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.forestTrack,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  permissionSecondaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  capturedWrap: {
    gap: SPACING.md,
  },
  scanningFrame: {
    position: 'relative',
    height: 260,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    backgroundColor: '#05140E',
    borderWidth: 1.5,
    borderColor: COLORS.emeraldGlow,
  },
  capturedImageDim: {
    width: '100%',
    height: '100%',
    opacity: 0.36,
  },
  scanningOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    gap: 8,
  },
  scanningTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textOnDark,
    textAlign: 'center',
    marginTop: 6,
  },
  scanningSub: {
    fontSize: 12.5,
    color: COLORS.textOnDarkMuted,
    textAlign: 'center',
  },
  capturedImageFrame: {
    position: 'relative',
    height: 170,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    backgroundColor: '#05140E',
    borderWidth: 1.5,
    borderColor: COLORS.emeraldGlow,
  },
  capturedImage: {
    width: '100%',
    height: '100%',
  },
  capturedBadge: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(10, 36, 27, 0.85)',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  capturedBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  capturedActionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  secondaryDarkBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.forestSurface,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.lg,
    paddingVertical: 10,
  },
  secondaryDarkBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  capturedDetailsCard: {
    backgroundColor: COLORS.cardTint,
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    gap: 6,
  },
  detailsTwoCol: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  detailsColHalf: {
    flex: 0.43,
  },
  detailsColMain: {
    flex: 0.57,
  },
  compactNameInput: {
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  optionalHint: {
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.textMuted,
    marginBottom: 6,
  },
  compactInciInput: {
    minHeight: 110,
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.md,
    padding: 10,
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textPrimary,
  },
  viewfinderFooter: {
    marginTop: SPACING.md,
    alignItems: 'center',
  },
  viewfinderCaption: {
    fontSize: 11.5,
    fontWeight: '500',
    color: COLORS.textOnDarkMuted,
    textAlign: 'center',
  },
  pasteCard: {
    backgroundColor: COLORS.cardTint,
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  pasteFieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: COLORS.emeraldText,
    marginBottom: 4,
  },
  nameInput: {
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.md,
    paddingHorizontal: 11,
    paddingVertical: 10,
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  pasteHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
    marginBottom: 4,
  },
  clearLink: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.coralText,
  },
  inciInput: {
    minHeight: 205,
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
    backgroundColor: 'rgba(228, 94, 62, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(228, 94, 62, 0.65)',
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#FFE0D8',
    lineHeight: 18,
  },
  ctaContainer: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.sm,
    backgroundColor: COLORS.forestBg,
  },
  analyzeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: COLORS.emerald,
    borderRadius: RADIUS.xl,
    paddingVertical: 15,
  },
  analyzeBtnDisabled: {
    opacity: 0.72,
  },
  analyzeBtnText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.textOnDark,
    letterSpacing: 0.2,
  },
});
