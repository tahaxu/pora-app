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
  type StyleProp,
  type TextStyle,
  type ViewStyle,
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
import { DEFAULT_SAMPLE_PRODUCT, SAMPLE_PRODUCTS } from '../data/samples';
import type { MainTabParamList, RootStackParamList } from '../navigation/types';
import { COLORS, RADIUS, SERIF_FONT, SPACING } from '../theme/theme';
import type { AnalyzedIngredient, SampleProduct } from '../types/inci';
import { analyzeIngredients, parseIngredientList } from '../utils/analyzer';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Scan'>,
  NativeStackScreenProps<RootStackParamList>
>;

type InputMode = 'scan' | 'paste';
type ScanViewMode = 'camera' | 'demo';

export const ScanScreen: React.FC<Props> = ({ navigation }) => {
  const isFocused = useIsFocused();
  const { profile, saveToShelf } = useApp();

  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  const [mode, setMode] = useState<InputMode>('scan');
  const [scanViewMode, setScanViewMode] = useState<ScanViewMode>('camera');
  const [facing, setFacing] = useState<CameraType>('back');
  const [torchOn, setTorchOn] = useState(false);
  const [cameraAvailable, setCameraAvailable] = useState<boolean>(
    Platform.OS !== 'web'
  );
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [capturedPhotoUri, setCapturedPhotoUri] = useState<string | null>(null);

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

  // Check web camera availability safely without throwing on insecure/headless browsers.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let mounted = true;
    (async () => {
      try {
        const available = await CameraView.isAvailableAsync();
        if (mounted) {
          setCameraAvailable(available);
        }
      } catch {
        if (mounted) {
          setCameraAvailable(false);
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Subtle horizontal scan beam animation (native-driver off on web).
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
  }, [mode, scanViewMode, capturedPhotoUri, scanProgress]);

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

  const handleRequestCamera = async () => {
    setCameraError(null);
    try {
      const response = await requestPermission();
      if (!response.granted) {
        setCameraError(
          'Camera permission denied. You can still upload a product photo from your gallery or use Demo Label.'
        );
      }
    } catch {
      setCameraError(
        'Unable to access camera on this device. Try picking a photo from your gallery.'
      );
    }
  };

  const handleTakePhoto = async () => {
    if (!cameraRef.current || isCapturing) return;
    setIsCapturing(true);
    setCameraError(null);
    try {
      const picture = await cameraRef.current.takePictureAsync({
        quality: 0.8,
      });
      if (picture?.uri) {
        setCapturedPhotoUri(picture.uri);
        setTorchOn(false);
        setValidationError(null);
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
        setCapturedPhotoUri(result.assets[0].uri);
        setTorchOn(false);
        setValidationError(null);
      }
    } catch {
      setCameraError('Could not open photo library on this device.');
    }
  };

  const handleRetake = () => {
    setCapturedPhotoUri(null);
    setScanViewMode('camera');
    setCameraError(null);
  };

  const inferCategory = (name: string): string => {
    const lower = name.toLowerCase();
    if (lower.includes('serum')) return 'Serum';
    if (lower.includes('spf') || lower.includes('sunscreen')) return 'Sunscreen';
    if (lower.includes('cleans') || lower.includes('wash')) return 'Cleanser';
    if (lower.includes('eye')) return 'Eye Care';
    if (lower.includes('oil')) return 'Oil';
    if (lower.includes('moistur') || lower.includes('cream') || lower.includes('gel')) {
      return 'Moisturizer';
    }
    return 'Skincare';
  };

  const handleAnalyze = () => {
    if (parsedCount === 0) {
      setValidationError(
        'Please paste at least one ingredient or pick a sample product before analyzing.'
      );
      if (mode === 'scan' && !capturedPhotoUri) {
        setMode('paste');
      }
      return;
    }

    const finalName = productName.trim() || 'Scanned Product';
    const finalMeta = productMeta.trim() || `${parsedCount} ingredients`;
    const saved = saveToShelf({
      name: finalName,
      category: inferCategory(finalName),
      meta: finalMeta,
      rawIngredients,
      photoUri: capturedPhotoUri ?? undefined,
    });

    setValidationError(null);
    navigation.navigate('Result', {
      productName: saved.name,
      productMeta: saved.meta,
      category: saved.category,
      rawIngredients: saved.rawIngredients,
      photoUri: saved.photoUri,
      shelfItemId: saved.id,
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
  const canShowLiveCamera =
    isFocused &&
    mode === 'scan' &&
    scanViewMode === 'camera' &&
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
              <>
                <View style={styles.viewfinderCard}>
                  <View style={styles.viewfinderTopRow}>
                    <Text style={styles.viewfinderPrompt}>
                      {capturedPhotoUri
                        ? 'Product photo captured'
                        : scanViewMode === 'camera'
                          ? 'Point camera at ingredient list'
                          : 'Frame the ingredient list'}
                    </Text>

                    <TouchableOpacity
                      activeOpacity={0.82}
                      onPress={() => {
                        if (capturedPhotoUri) {
                          handleRetake();
                        } else {
                          setScanViewMode((prev) =>
                            prev === 'camera' ? 'demo' : 'camera'
                          );
                          setCameraError(null);
                        }
                      }}
                      style={styles.modeToggleBadge}
                    >
                      <Ionicons
                        name={
                          capturedPhotoUri
                            ? 'refresh-outline'
                            : scanViewMode === 'camera'
                              ? 'sparkles-outline'
                              : 'camera-outline'
                        }
                        size={12}
                        color={COLORS.emeraldGlow}
                      />
                      <Text style={styles.modeToggleText}>
                        {capturedPhotoUri
                          ? 'Retake'
                          : scanViewMode === 'camera'
                            ? 'Demo Label'
                            : 'Live Camera'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* State 1: Captured Product Photo */}
                  {capturedPhotoUri ? (
                    <View style={styles.capturedWrap}>
                      <View style={styles.capturedImageFrame}>
                        <Image
                          source={{ uri: capturedPhotoUri }}
                          style={styles.capturedImage}
                          resizeMode="cover"
                        />
                        <View style={styles.capturedBadge}>
                          <Ionicons
                            name="checkmark-circle"
                            size={14}
                            color={COLORS.emeraldGlow}
                          />
                          <Text style={styles.capturedBadgeText}>
                            Photo captured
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
                          <Text style={styles.secondaryDarkBtnText}>Retake</Text>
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

                      {/* Confirm/Edit INCI list alongside captured photo */}
                      <View style={styles.capturedDetailsCard}>
                        <Text style={styles.pasteFieldLabel}>
                          CAPTURED PRODUCT DETAILS
                        </Text>
                        <TextInput
                          value={productName}
                          onChangeText={(text) => {
                            setProductName(text);
                            setSelectedSampleId('');
                          }}
                          placeholder="Product name"
                          placeholderTextColor={COLORS.textMuted}
                          style={styles.compactNameInput}
                        />
                        <Text style={styles.capturedHelper}>
                          Live OCR is simulated in Expo Go/Web preview. Review
                          or paste the label’s INCI text below, then tap Analyze
                          Ingredients.
                        </Text>
                        <TextInput
                          value={rawIngredients}
                          onChangeText={(text) => {
                            setRawIngredients(text);
                            setSelectedSampleId('');
                            if (
                              validationError &&
                              parseIngredientList(text).length > 0
                            ) {
                              setValidationError(null);
                            }
                          }}
                          multiline
                          textAlignVertical="top"
                          placeholder="Paste INCI ingredients from the bottle..."
                          placeholderTextColor={COLORS.textMuted}
                          style={styles.compactInciInput}
                          autoCapitalize="none"
                          autoCorrect={false}
                        />
                      </View>
                    </View>
                  ) : scanViewMode === 'camera' ? (
                    /* State 2: Live Camera or Permission Prompt */
                    canShowLiveCamera ? (
                      <View style={styles.cameraStage}>
                        <View
                          style={styles.cameraFrame}
                          onLayout={(e) => {
                            const h = e.nativeEvent.layout.height;
                            if (h > 80) setLabelCardHeight(h);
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

                          {/* Viewfinder corners & scan beam overlay */}
                          <View
                            pointerEvents="none"
                            style={styles.cameraOverlay}
                          >
                            <View style={[styles.corner, styles.cornerTL]} />
                            <View style={[styles.corner, styles.cornerTR]} />
                            <View style={[styles.corner, styles.cornerBL]} />
                            <View style={[styles.corner, styles.cornerBR]} />

                            <Animated.View
                              style={[
                                styles.scanLine,
                                {
                                  transform: [
                                    { translateY: scanLineTranslateY },
                                  ],
                                },
                              ]}
                            />
                          </View>

                          {/* Top Floating Camera Controls */}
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
                                    torchOn
                                      ? COLORS.forestBg
                                      : COLORS.textOnDark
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

                        {/* Camera Shutter Bar */}
                        <View style={styles.shutterBar}>
                          <TouchableOpacity
                            accessibilityLabel="Pick from gallery"
                            activeOpacity={0.84}
                            onPress={handlePickFromGallery}
                            style={styles.shutterSideBtn}
                          >
                            <Ionicons
                              name="images-outline"
                              size={20}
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
                                  size={22}
                                  color={COLORS.forestBg}
                                />
                              )}
                            </View>
                          </TouchableOpacity>

                          <TouchableOpacity
                            accessibilityLabel="Switch to demo label"
                            activeOpacity={0.84}
                            onPress={() => setScanViewMode('demo')}
                            style={styles.shutterSideBtn}
                          >
                            <Ionicons
                              name="sparkles-outline"
                              size={20}
                              color={COLORS.emeraldGlow}
                            />
                            <Text style={styles.shutterSideLabel}>Demo</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : (
                      /* Permission Request or No-Webcam Fallback */
                      <View style={styles.permissionCard}>
                        <View style={styles.permissionIconCircle}>
                          <Ionicons
                            name="camera-outline"
                            size={30}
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
                              ? 'Upload a bottle photo from your gallery or preview our live highlighted Demo Label.'
                              : 'Grant camera access to photograph ingredient labels right inside PoreCheck.'}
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
                    )
                  ) : (
                    /* State 3: Interactive Auto-OCR Demo Preview */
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
                          <Text
                            style={styles.labelProductName}
                            numberOfLines={1}
                          >
                            {productName.trim() || 'Custom Product'}
                          </Text>
                          <Text
                            style={styles.labelProductMeta}
                            numberOfLines={1}
                          >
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

                        <Animated.View
                          pointerEvents="none"
                          style={[
                            styles.scanLine,
                            { transform: [{ translateY: scanLineTranslateY }] },
                          ]}
                        />
                      </View>
                    </View>
                  )}

                  {/* Viewfinder Footer */}
                  <View style={styles.viewfinderFooter}>
                    <Text style={styles.viewfinderCaption}>
                      {triggerCount > 0
                        ? `${triggerCount} potential ${triggerCount === 1 ? 'trigger' : 'triggers'} highlighted for your skin profile`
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
                          onPress={() => {
                            handleSelectSample(sample);
                            if (!capturedPhotoUri) {
                              setScanViewMode('demo');
                            }
                          }}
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
                    if (
                      validationError &&
                      parseIngredientList(text).length > 0
                    ) {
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

          {/* Bottom Analyze CTA */}
          <View style={styles.ctaContainer}>
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={handleAnalyze}
              style={styles.analyzeBtn}
            >
              <Ionicons name="sparkles" size={18} color={COLORS.textOnDark} />
              <Text style={styles.analyzeBtnText}>Analyze Ingredients</Text>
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
  modeToggleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.forestSurface,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  modeToggleText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textOnDark,
  },
  cameraStage: {
    gap: SPACING.md,
  },
  cameraFrame: {
    position: 'relative',
    height: 290,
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
    margin: 14,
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
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(10, 36, 27, 0.72)',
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
    minWidth: 64,
    paddingVertical: 6,
  },
  shutterSideLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textOnDarkMuted,
  },
  shutterOuter: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 3,
    borderColor: COLORS.emeraldGlow,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(67, 186, 141, 0.14)',
  },
  shutterInner: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.labelBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionCard: {
    backgroundColor: COLORS.forestSurface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    paddingVertical: SPACING.xxl,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  permissionIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.forestTrack,
    borderWidth: 1,
    borderColor: COLORS.forestBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  permissionTitle: {
    fontSize: 16.5,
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
  capturedImageFrame: {
    position: 'relative',
    height: 200,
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
  compactNameInput: {
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.md,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  capturedHelper: {
    fontSize: 11.5,
    lineHeight: 16,
    color: COLORS.textSecondary,
  },
  compactInciInput: {
    minHeight: 82,
    backgroundColor: COLORS.cardWhite,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.md,
    padding: 10,
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textPrimary,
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
    opacity: 0.85,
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
    opacity: 0.65,
  },
  viewfinderFooter: {
    marginTop: SPACING.md,
    alignItems: 'center',
    gap: 6,
  },
  viewfinderCaption: {
    fontSize: 12,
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
    marginTop: SPACING.md,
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
    paddingVertical: 8,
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
    marginBottom: 4,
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
  analyzeBtnText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.textOnDark,
    letterSpacing: 0.2,
  },
});
