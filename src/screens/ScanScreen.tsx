import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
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
import { useApp } from '../context/AppContext';
import { DEFAULT_SAMPLE_PRODUCT } from '../data/samples';
import type { MainTabParamList, RootStackParamList } from '../navigation/types';
import { inferCategory } from '../services/productLookup';
import { scanProductImage } from '../services/productScanner';
import { COLORS, RADIUS, SERIF_FONT, SPACING } from '../theme/theme';
import type { ScanMatchSource } from '../types/inci';
import { parseIngredientList } from '../utils/analyzer';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Scan'>,
  NativeStackScreenProps<RootStackParamList>
>;

type InputMode = 'scan' | 'paste';

const MATCH_SOURCE_LABELS: Record<ScanMatchSource, string> = {
  ai_vision: 'Identified by AI Vision',
  barcode: 'Barcode match',
  brand_search: 'Identified from brand',
  ingredient_search: 'Matched by ingredients',
  manual: 'Manual entry',
};

export const ScanScreen: React.FC<Props> = ({ navigation }) => {
  const isFocused = useIsFocused();
  const { saveToShelf, geminiApiKey } = useApp();

  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  const [mode, setMode] = useState<InputMode>('scan');
  const [facing, setFacing] = useState<CameraType>('back');
  const [torchOn, setTorchOn] = useState(false);
  const [cameraAvailable, setCameraAvailable] = useState<boolean>(
    Platform.OS !== 'web'
  );
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);

  // Scan state — starts completely empty (never leaks sample/demo ingredients).
  const [capturedPhotoUri, setCapturedPhotoUri] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStage, setScanStage] = useState<string>('');
  const [scanNotice, setScanNotice] = useState<string | null>(null);

  const [brandName, setBrandName] = useState<string>('');
  const [productName, setProductName] = useState<string>('');
  const [productCategory, setProductCategory] = useState<string>('');
  const [productMeta, setProductMeta] = useState<string>('');
  const [officialImageUrl, setOfficialImageUrl] = useState<string | undefined>(
    undefined
  );
  const [matchSource, setMatchSource] = useState<ScanMatchSource | undefined>(
    undefined
  );
  const [rawIngredients, setRawIngredients] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);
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

  const resetScanFields = () => {
    setBrandName('');
    setProductName('');
    setProductCategory('');
    setProductMeta('');
    setOfficialImageUrl(undefined);
    setMatchSource(undefined);
    setRawIngredients('');
    setScanNotice(null);
    setValidationError(null);
  };

  const runRealImageScan = async (uri: string) => {
    setCapturedPhotoUri(uri);
    setTorchOn(false);
    setMode('scan');
    resetScanFields();
    setIsScanning(true);
    setScanStage('Preparing image...');

    try {
      const outcome = await scanProductImage({
        uri,
        geminiApiKey,
        onProgress: (stage) => setScanStage(stage),
      });

      setBrandName(outcome.brand || '');
      setProductName(
        outcome.productName === 'Scanned Product' ? '' : outcome.productName
      );
      setProductCategory(outcome.category || '');
      setProductMeta(outcome.meta || '');
      setOfficialImageUrl(outcome.officialImageUrl);
      setMatchSource(outcome.matchSource);
      setRawIngredients(outcome.ingredientsText);
      setScanNotice(outcome.statusMessage || null);
    } catch {
      setScanNotice(
        'Could not process this image. Retake with a closer view of the ingredients list or paste manually.'
      );
    } finally {
      setIsScanning(false);
      setScanStage('');
    }
  };

  const handleRequestCamera = async () => {
    setCameraError(null);
    try {
      const response = await requestPermission();
      if (!response.granted) {
        setCameraError(
          'Camera permission denied. You can upload a product photo from your gallery or paste ingredients manually.'
        );
      }
    } catch {
      setCameraError(
        'Unable to access camera on this device. Try picking a photo from your gallery.'
      );
    }
  };

  const handleTakePhoto = async () => {
    if (!cameraRef.current || isCapturing || isScanning) return;
    setIsCapturing(true);
    setCameraError(null);
    try {
      const picture = await cameraRef.current.takePictureAsync({
        quality: 0.85,
      });
      if (picture?.uri) {
        await runRealImageScan(picture.uri);
      }
    } catch {
      setCameraError(
        'Could not capture photo. Try again or pick an image from your gallery.'
      );
    } finally {
      setIsCapturing(false);
    }
  };

  const handlePickFromGallery = async () => {
    setCameraError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        await runRealImageScan(result.assets[0].uri);
      }
    } catch {
      setCameraError('Could not open photo library on this device.');
    }
  };

  const handleRetake = () => {
    setCapturedPhotoUri(null);
    setIsScanning(false);
    setScanStage('');
    setCameraError(null);
    resetScanFields();
  };

  const handleClearPaste = () => {
    resetScanFields();
  };

  const handleFillExamplePaste = () => {
    setBrandName('');
    setProductName(DEFAULT_SAMPLE_PRODUCT.name);
    setProductCategory('Moisturizer');
    setProductMeta(DEFAULT_SAMPLE_PRODUCT.meta);
    setOfficialImageUrl(undefined);
    setMatchSource('manual');
    setRawIngredients(DEFAULT_SAMPLE_PRODUCT.rawIngredients);
    setValidationError(null);
  };

  const handleAnalyze = () => {
    if (isScanning) return;
    if (parsedCount === 0) {
      setValidationError(
        capturedPhotoUri
          ? 'No ingredients were extracted yet. Retake a clearer photo of the INCI list or paste it in the box above.'
          : 'Please scan a product photo or paste an ingredient list before analyzing.'
      );
      return;
    }

    const finalName = productName.trim() || 'Scanned Product';
    const finalBrand = brandName.trim() || undefined;
    const finalCategory =
      productCategory.trim() || inferCategory(`${finalBrand || ''} ${finalName}`);
    const finalMeta = productMeta.trim() || `${parsedCount} ingredients`;
    const finalMatchSource: ScanMatchSource = matchSource ?? 'manual';

    const saved = saveToShelf({
      name: finalName,
      brand: finalBrand,
      category: finalCategory,
      meta: finalMeta,
      rawIngredients,
      photoUri: capturedPhotoUri ?? undefined,
      officialImageUrl,
      matchSource: finalMatchSource,
    });

    setValidationError(null);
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
    });
  };

  const canShowLiveCamera =
    isFocused &&
    mode === 'scan' &&
    !capturedPhotoUri &&
    Boolean(permission?.granted) &&
    cameraAvailable &&
    !cameraError;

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
                    PoreCheck • Clinical INCI AI
                  </Text>
                </View>
                <Text style={styles.headline}>Scan{'\n'}Ingredients</Text>
              </View>

              <View style={styles.counterPill}>
                <Text style={styles.counterLine}>
                  <Text style={styles.counterDot}>• </Text>
                  {parsedCount}{' '}
                  {parsedCount === 1 ? 'ingredient' : 'ingredients'}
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
              <View style={styles.viewfinderCard}>
                <View style={styles.viewfinderTopRow}>
                  <Text style={styles.viewfinderPrompt}>
                    {isScanning
                      ? scanStage || 'Scanning photo...'
                      : capturedPhotoUri
                        ? 'Scan complete — review & analyze'
                        : 'Point camera at product or ingredient list'}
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
                      <Text style={styles.retakeBadgeText}>Retake</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* State 1: Photo Captured (Scanning or Real OCR Result) */}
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
                            {scanStage || 'Reading label...'}
                          </Text>
                          <Text style={styles.scanningSub}>
                            Extracting ingredients & matching brand online
                          </Text>
                        </View>
                      </View>
                    ) : (
                      <>
                        {/* Official Product Match Card OR Captured Photo */}
                        {officialImageUrl || brandName ? (
                          <View style={styles.matchPreviewCard}>
                            <View style={styles.matchImgBox}>
                              <Image
                                source={{
                                  uri: officialImageUrl || capturedPhotoUri,
                                }}
                                style={styles.matchImg}
                                resizeMode={
                                  officialImageUrl ? 'contain' : 'cover'
                                }
                              />
                            </View>
                            <View style={styles.matchInfoCol}>
                              {brandName ? (
                                <Text style={styles.matchBrandEyebrow}>
                                  {brandName.toUpperCase()}
                                </Text>
                              ) : null}
                              <Text
                                style={styles.matchProductTitle}
                                numberOfLines={2}
                              >
                                {productName.trim() || 'Scanned Product'}
                              </Text>
                              {matchSource && matchSource !== 'manual' && (
                                <View style={styles.matchSourcePill}>
                                  <Ionicons
                                    name="checkmark-circle"
                                    size={12}
                                    color={COLORS.emeraldText}
                                  />
                                  <Text style={styles.matchSourceText}>
                                    {MATCH_SOURCE_LABELS[matchSource]}
                                  </Text>
                                </View>
                              )}
                            </View>
                            {officialImageUrl && (
                              <Image
                                source={{ uri: capturedPhotoUri }}
                                style={styles.originalMiniThumb}
                                resizeMode="cover"
                              />
                            )}
                          </View>
                        ) : (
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
                                Captured photo
                              </Text>
                            </View>
                          </View>
                        )}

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
                              Retake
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
                              Gallery
                            </Text>
                          </TouchableOpacity>
                        </View>

                        {scanNotice && (
                          <View style={styles.noticeBanner}>
                            <Ionicons
                              name="information-circle-outline"
                              size={16}
                              color={COLORS.emeraldGlow}
                            />
                            <Text style={styles.noticeText}>{scanNotice}</Text>
                          </View>
                        )}

                        {/* Editable Real OCR Extracted Details */}
                        <View style={styles.capturedDetailsCard}>
                          <View style={styles.detailsTwoCol}>
                            <View style={styles.detailsColHalf}>
                              <Text style={styles.pasteFieldLabel}>BRAND</Text>
                              <TextInput
                                value={brandName}
                                onChangeText={setBrandName}
                                placeholder="Brand (auto)"
                                placeholderTextColor={COLORS.textMuted}
                                style={styles.compactNameInput}
                              />
                            </View>
                            <View style={styles.detailsColMain}>
                              <Text style={styles.pasteFieldLabel}>
                                PRODUCT NAME
                              </Text>
                              <TextInput
                                value={productName}
                                onChangeText={setProductName}
                                placeholder="Product name"
                                placeholderTextColor={COLORS.textMuted}
                                style={styles.compactNameInput}
                              />
                            </View>
                          </View>

                          <View style={styles.pasteHeaderRow}>
                            <Text style={styles.pasteFieldLabel}>
                              EXTRACTED INGREDIENTS ({parsedCount})
                            </Text>
                            {rawIngredients.length > 0 && (
                              <TouchableOpacity
                                onPress={() => setRawIngredients('')}
                                hitSlop={8}
                              >
                                <Text style={styles.clearLink}>Clear</Text>
                              </TouchableOpacity>
                            )}
                          </View>

                          <TextInput
                            value={rawIngredients}
                            onChangeText={(text) => {
                              setRawIngredients(text);
                              if (
                                validationError &&
                                parseIngredientList(text).length > 0
                              ) {
                                setValidationError(null);
                              }
                            }}
                            multiline
                            textAlignVertical="top"
                            placeholder="Extracted INCI ingredients appear here. Edit or paste if the label was cut off..."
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
                  /* State 2: Live Camera Viewfinder */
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
                              'Camera failed to start on this device.'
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
                            accessibilityLabel="Toggle flashlight"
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
                          accessibilityLabel="Flip camera"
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
                        accessibilityLabel="Pick from gallery"
                        activeOpacity={0.84}
                        onPress={handlePickFromGallery}
                        style={styles.shutterSideBtn}
                      >
                        <Ionicons
                          name="images-outline"
                          size={21}
                          color={COLORS.textOnDark}
                        />
                        <Text style={styles.shutterSideLabel}>Gallery</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        accessibilityLabel="Take product photo"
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
                        accessibilityLabel="Switch to manual paste"
                        activeOpacity={0.84}
                        onPress={() => {
                          setMode('paste');
                          setValidationError(null);
                        }}
                        style={styles.shutterSideBtn}
                      >
                        <Ionicons
                          name="document-text-outline"
                          size={21}
                          color={COLORS.emeraldGlow}
                        />
                        <Text style={styles.shutterSideLabel}>Paste</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  /* State 3: Camera Permission Prompt or No-Webcam Fallback */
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
                        ? 'Camera unavailable in this browser'
                        : cameraError
                          ? 'Camera unavailable'
                          : 'Scan a skincare product'}
                    </Text>
                    <Text style={styles.permissionBody}>
                      {cameraError
                        ? cameraError
                        : !cameraAvailable
                          ? 'Upload a bottle or back-label photo from your gallery to extract its ingredients automatically.'
                          : 'Photograph the ingredient list or front label — PoreCheck extracts the real INCI text and finds the product online.'}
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
                            Open Camera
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
                          Pick from Gallery
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                <View style={styles.viewfinderFooter}>
                  <Text style={styles.viewfinderCaption}>
                    {geminiApiKey
                      ? 'AI Vision + Web Search enabled • Real label extraction'
                      : 'Real OCR + Online Brand & Ingredient Lookup'}
                  </Text>
                </View>
              </View>
            ) : (
              /* Paste Manually Mode */
              <View style={styles.pasteCard}>
                <View style={styles.detailsTwoCol}>
                  <View style={styles.detailsColHalf}>
                    <Text style={styles.pasteFieldLabel}>BRAND</Text>
                    <TextInput
                      value={brandName}
                      onChangeText={setBrandName}
                      placeholder="e.g. CeraVe"
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.nameInput}
                    />
                  </View>
                  <View style={styles.detailsColMain}>
                    <Text style={styles.pasteFieldLabel}>PRODUCT NAME</Text>
                    <TextInput
                      value={productName}
                      onChangeText={setProductName}
                      placeholder="e.g. Moisturising Lotion"
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.nameInput}
                    />
                  </View>
                </View>

                <View style={styles.pasteHeaderRow}>
                  <Text style={styles.pasteFieldLabel}>
                    PASTE INCI INGREDIENT LIST
                  </Text>
                  <View style={styles.pasteActionsRow}>
                    <TouchableOpacity
                      onPress={handleFillExamplePaste}
                      hitSlop={8}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.resetLink}>Try example</Text>
                    </TouchableOpacity>
                    <Text style={styles.actionDivider}>•</Text>
                    <TouchableOpacity
                      onPress={handleClearPaste}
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
                    if (
                      validationError &&
                      parseIngredientList(text).length > 0
                    ) {
                      setValidationError(null);
                    }
                  }}
                  multiline
                  textAlignVertical="top"
                  placeholder="Paste INCI ingredients separated by commas, e.g. Aqua, Glycerin, Niacinamide, Ceramide NP..."
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.inciInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <Text style={styles.pasteTip}>
                  Tip: Copy ingredients directly from Sephora, Ulta, Trendyol,
                  or brand websites.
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

          {/* Bottom Analyze CTA */}
          <View style={styles.ctaContainer}>
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={handleAnalyze}
              disabled={isScanning}
              style={[styles.analyzeBtn, isScanning && styles.analyzeBtnDisabled]}
            >
              {isScanning ? (
                <ActivityIndicator size="small" color={COLORS.textOnDark} />
              ) : (
                <Ionicons name="sparkles" size={18} color={COLORS.textOnDark} />
              )}
              <Text style={styles.analyzeBtnText}>
                {isScanning ? 'Scanning Product...' : 'Analyze Ingredients'}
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
  matchPreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.labelBg,
    borderRadius: RADIUS.xl,
    borderWidth: 1.5,
    borderColor: COLORS.emeraldGlow,
    padding: SPACING.md,
  },
  matchImgBox: {
    width: 68,
    height: 68,
    borderRadius: RADIUS.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchImg: {
    width: '100%',
    height: '100%',
  },
  matchInfoCol: {
    flex: 1,
    gap: 3,
  },
  matchBrandEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.emeraldText,
  },
  matchProductTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  matchSourcePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 2,
  },
  matchSourceText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  originalMiniThumb: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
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
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(67, 186, 141, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(67, 186, 141, 0.35)',
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textOnDark,
    fontWeight: '500',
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
    flex: 0.42,
  },
  detailsColMain: {
    flex: 0.58,
  },
  compactNameInput: {
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  compactInciInput: {
    minHeight: 102,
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
    marginBottom: 4,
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
    minHeight: 200,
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
    opacity: 0.65,
  },
  analyzeBtnText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.textOnDark,
    letterSpacing: 0.2,
  },
});
