/**
 * English source of truth for all PoreCheck UI strings.
 * Every translation file must provide the exact same keys (`Record<TranslationKey, string>`).
 * Keep `{placeholder}` tokens verbatim in all translations.
 */
export const en = {
  // Common
  'common.cancel': 'Cancel',
  'common.close': 'Close',
  'common.done': 'Done',
  'common.save': 'Save',
  'common.continue': 'Continue',
  'common.back': 'Go back',
  'common.edit': 'Edit',
  'common.clear': 'Clear',
  'common.gotIt': 'Got it',
  'common.justNow': 'Just now',
  'common.yesterday': 'Yesterday',
  'common.daysAgo': '{count} days ago',
  'common.weekAgo': '1 week ago',
  'common.weeksAgo': '{count} weeks ago',

  // Tabs
  'tabs.scan': 'Scan',
  'tabs.search': 'Search',
  'tabs.shelf': 'Shelf',
  'tabs.profile': 'Profile',

  // Skin types
  'skinType.oily.label': 'Oily',
  'skinType.oily.subtitle': 'Shiny by midday, visible pores',
  'skinType.oily.tag': 'All-over shine',
  'skinType.combination.label': 'Combination',
  'skinType.combination.subtitle': 'Oily T-zone, drier cheeks',
  'skinType.combination.tag': 'T-zone shine + dry cheeks',
  'skinType.normal.label': 'Normal',
  'skinType.normal.subtitle': 'Balanced, rarely breaks out',
  'skinType.normal.tag': 'Calm & even',
  'skinType.dry.label': 'Dry',
  'skinType.dry.subtitle': 'Tight, flaky, or rough',
  'skinType.dry.tag': 'Tight after washing',

  // Skin concerns
  'concern.comedones.label': 'Comedones',
  'concern.comedones.tag': 'Non-inflamed bumps',
  'concern.comedones.description': 'Blackheads, whiteheads & clogged pores',
  'concern.inflammatory.label': 'Inflammatory acne',
  'concern.inflammatory.tag': 'Deep & painful',
  'concern.inflammatory.description': 'Red, swollen or tender pimples',
  'concern.fungal.label': 'Fungal acne',
  'concern.fungal.tag': 'Itchy clusters',
  'concern.fungal.description': 'Tiny uniform itchy bumps on forehead/jaw',
  'concern.sensitivity.label': 'Sensitivity',
  'concern.sensitivity.tag': 'Reacts easily',
  'concern.sensitivity.description': 'Redness, stinging or burning barrier',

  // Categories
  'category.Skincare': 'Skincare',
  'category.Moisturizer': 'Moisturizer',
  'category.Cleanser': 'Cleanser',
  'category.Serum': 'Serum',
  'category.Sunscreen': 'Sunscreen',
  'category.Eye Care': 'Eye Care',
  'category.Toner': 'Toner',
  'category.Mask': 'Mask',
  'category.Oil': 'Oil',

  // Irritation risk
  'irritation.Very Low': 'Very Low',
  'irritation.Low': 'Low',
  'irritation.Moderate': 'Moderate',
  'irritation.High': 'High',

  // Shared ingredient metrics
  'metric.comedogenic': 'COMEDOGENIC',
  'metric.fungalAcne': 'FUNGAL ACNE',
  'metric.irritation': 'IRRITATION',
  'metric.comedogenicOutOf5': '{rating}/5 Comedogenic',
  'metric.nonClogging': 'Non-clogging',
  'metric.lowRisk': 'Low risk',
  'metric.clogger': 'Clogger',
  'metric.potentialTrigger': 'Potential Trigger',
  'metric.fungalSafe': 'Fungal Acne Safe',
  'metric.riskLevel': '{risk} Risk',
  'metric.quickVerdict': 'QUICK VERDICT (TL;DR)',
  'metric.bestFor': 'BEST FOR',
  'metric.watchOutIf': 'WATCH OUT IF',
  'metric.keyBenefits': 'KEY BENEFITS',

  // Errors
  'errors.aiNotConfigured':
    'Online AI analysis is currently unavailable. Built-in ingredient analysis remains available.',
  'errors.aiAuth':
    'AI service is temporarily unavailable. Please try again later.',
  'errors.aiUnavailable':
    'Could not reach PoreCheck AI. Check your internet connection and try again.',
  'errors.network': 'Network error. Check your connection and try again.',

  // Welcome
  'welcome.tagline': 'Clinical INCI AI',
  'welcome.headline': 'Know what’s in your skincare before it breaks you out.',
  'welcome.previewEyebrow': 'LIVE LABEL SCAN PREVIEW',
  'welcome.previewProduct': 'Daily Moisturizer • 50 ml',
  'welcome.previewDangerBadge': '5/5 Pore Clogger',
  'welcome.previewSafeBadge': 'Safe',
  'welcome.feature1': 'Scan any ingredient list in seconds',
  'welcome.feature2': 'Get a score made for your skin',
  'welcome.feature3': 'Spot pore-clogging & fungal acne triggers',
  'welcome.cta': 'Get started',
  'welcome.caption': 'Takes 1 minute • No account needed',

  // Onboarding
  'onboarding.skinType.stepEdit': 'Edit Skin Type',
  'onboarding.skinType.step': 'Step 1 of 2',
  'onboarding.skinType.passport': 'Skin Passport',
  'onboarding.skinType.title': 'What’s your skin type?',
  'onboarding.skinType.tipEyebrow': '2-HOUR WASH TEST',
  'onboarding.skinType.tipBody': 'How does your skin feel 2 hours after cleansing?',
  'onboarding.skinType.bestMatch': 'Best match',
  'onboarding.skinType.save': 'Save Skin Type',
  'onboarding.concerns.stepEdit': 'Edit Concerns',
  'onboarding.concerns.step': 'Step 2 of 2',
  'onboarding.concerns.filters': 'Trigger Filters',
  'onboarding.concerns.title': 'What are you dealing with?',
  'onboarding.concerns.subtitle': 'Choose all that match what you see on your skin.',
  'onboarding.concerns.looksLike': 'Looks like: {description}',
  'onboarding.concerns.activeFilterOne': '{count} active trigger filter',
  'onboarding.concerns.activeFilterMany': '{count} active trigger filters',
  'onboarding.concerns.save': 'Save Concerns',

  // Skin Profile Modal
  'skinModal.eyebrow': 'ACTIVE SKIN PROFILE',
  'skinModal.title': 'Personalize Triggers',
  'skinModal.closeLabel': 'Close skin profile filter',
  'skinModal.sectionType': '1. Skin type',
  'skinModal.sectionConcerns': '2. Active trigger filters',
  'skinModal.activeCount': '{count} active',
  'skinModal.apply': 'Apply & Recalculate',

  // Paywall
  'paywall.badge': 'PORECHECK PRO',
  'paywall.closeLabel': 'Close paywall',
  'paywall.limitBanner': 'You have used all {limit} free scans',
  'paywall.searchLimitBanner': 'You have used all {limit} free ingredient searches',
  'paywall.headline': 'Never miss an acne trigger again',
  'paywall.timeline1': 'Today: Full access unlocked',
  'paywall.timeline2': 'Day 2: Reminder before renewal',
  'paywall.timeline3': 'Day 3: {plan} plan starts ({price}{unit}) — cancel anytime',
  'paywall.yearly.title': 'Yearly',
  'paywall.yearly.subtitle': '3-day free trial included',
  'paywall.yearly.badge': 'BEST VALUE',
  'paywall.monthly.title': 'Monthly',
  'paywall.monthly.subtitle': 'Standard billing',
  'paywall.weekly.title': 'Weekly',
  'paywall.weekly.subtitle': 'Standard billing',
  'paywall.unit.year': '/ year',
  'paywall.unit.month': '/ month',
  'paywall.unit.week': '/ week',
  'paywall.equiv.week': '{price} / week',
  'paywall.equiv.billedWeekly': 'Billed weekly',
  'paywall.cta.keepYearly': 'Keep Yearly Plan',
  'paywall.cta.tryFree': 'Start 3-Day Free Trial',
  'paywall.cta.switchTo': 'Switch to {plan}',
  'paywall.cta.startPlan': 'Start {plan} Plan',
  'paywall.billing.yearly':
    '3-day free trial, then {price}/year billed annually. Auto-renews unless canceled at least 24 hours before the end of the trial or current period in your store account settings.',
  'paywall.billing.standard':
    '{price}{unit}. Auto-renews unless canceled at least 24 hours before the end of the current period in your store account settings.',
  'paywall.trialReminderTitle': 'PoreCheck Pro',
  'paywall.trialReminderBody':
    'Your 3-day free trial ends tomorrow. Manage or cancel anytime in App Store settings.',
  'paywall.purchaseErrorTitle': 'Purchase Unavailable',
  'paywall.purchaseErrorBody':
    'We could not complete your purchase right now. Please check your connection and try again.',
  'paywall.offeringsUnavailable':
    'Subscription plans could not be loaded from the App Store. Please check your connection and try again.',
  'paywall.restore': 'Restore Purchases',
  'paywall.terms': 'Terms of Use (EULA)',
  'paywall.privacy': 'Privacy Policy',
  'paywall.restoreTitle': 'Restore Purchases',
  'paywall.restoreActive': 'Your PoreCheck Pro access is already active on this device.',
  'paywall.restoreNone':
    'No active App Store or Google Play subscription was found for this account.',

  // Legal modal (unified Privacy Policy & Terms of Use)
  'legal.title': 'Privacy & Terms',
  'legal.privacyTab': 'Privacy Policy',
  'legal.termsTab': 'Terms of Use',
  'legal.privacyStorageTitle': 'Local Device Storage',
  'legal.privacyStorageBody':
    'Your skin profile, saved shelf products, scan usage, and language preference are stored locally on your device. No account is required, and you can clear your saved shelf products and skin profile anytime from Profile → Clear All Data.',
  'legal.privacyCameraTitle': 'How Camera & Gallery Photos Are Processed',
  'legal.privacyCameraBody':
    'When you take or select a product photo, the original image is sent securely over HTTPS solely to read and analyze the visible cosmetic ingredient list. Raw photos are not altered or regenerated by AI, are not used for advertising or tracking, and are not permanently stored on PoreCheck servers.',
  'legal.privacyLinkBtn': 'Open full Privacy Policy online',
  'legal.termsUseTitle': 'Use of PoreCheck',
  'legal.termsUseBody':
    'PoreCheck provides cosmetic ingredient reference scores for informational purposes only. It is not medical advice, diagnosis, or treatment. Always consult a qualified dermatologist for persistent skin conditions.',
  'legal.termsSubTitle': 'Subscriptions & Free Trial',
  'legal.termsSubBody':
    'The annual plan includes a 3-day free trial and automatically renews at the plan price shown at purchase unless canceled at least 24 hours before the end of the trial or billing period. Manage or cancel subscriptions anytime in your App Store or Google Play account settings.',
  'legal.termsLinkBtn': 'Open Terms of Use (EULA) online',

  // Scan
  'scan.brandTag': 'PoreCheck • Clinical INCI AI',
  'scan.headline': 'Scan\nIngredients',
  'scan.countOne': '{count} ingredient',
  'scan.countMany': '{count} ingredients',
  'scan.detected': 'detected',
  'scan.tabScan': 'Scan label',
  'scan.tabPaste': 'Paste manually',
  'scan.promptReading': 'Reading ingredients...',
  'scan.promptReview': 'Review extracted ingredients',
  'scan.promptPoint': 'Point camera at the INGREDIENTS list',
  'scan.retake': 'Retake',
  'scan.gallery': 'Gallery',
  'scan.paste': 'Paste',
  'scan.scanningSub': 'Checking for a valid INCI list in your photo',
  'scan.capturedPhoto': 'Captured photo',
  'scan.brandOptional': 'BRAND (OPTIONAL)',
  'scan.brandPlaceholder': 'e.g. CeraVe',
  'scan.productOptional': 'PRODUCT NAME (OPTIONAL)',
  'scan.productPlaceholder': 'e.g. Moisturising Lotion',
  'scan.optionalHint':
    'Optional: enter Brand & Product Name to fetch the official product photo for Result & Shelf.',
  'scan.extractedLabel': 'EXTRACTED INGREDIENTS ({count})',
  'scan.extractedPlaceholder': 'Extracted INCI ingredients appear here...',
  'scan.cameraStartFailed': 'Camera failed to start on this device.',
  'scan.a11yTorch': 'Toggle flashlight',
  'scan.a11yFlip': 'Flip camera',
  'scan.a11yGallery': 'Pick from gallery',
  'scan.a11yCapture': 'Take product photo',
  'scan.a11yPaste': 'Switch to manual paste',
  'scan.cameraUnavailableBrowser': 'Camera unavailable in this browser',
  'scan.cameraUnavailable': 'Camera unavailable',
  'scan.cameraTitle': 'Scan an ingredient list',
  'scan.cameraBodyBrowser':
    'Upload a clear photo of the INGREDIENTS label from your gallery.',
  'scan.cameraBody':
    'Take a sharp photo of the INGREDIENTS section — PoreCheck validates and scores every ingredient.',
  'scan.openCamera': 'Open Camera',
  'scan.pickGallery': 'Pick from Gallery',
  'scan.footerActive': 'AI Vision OCR & ingredient analysis active',
  'scan.footerMissingKey': 'On-device OCR and built-in INCI analysis active',
  'scan.pasteLabel': 'PASTE INGREDIENT LIST',
  'scan.pastePlaceholder':
    'Paste skincare ingredients (INCI or any language), e.g. Aqua, Glycerin, Niacinamide...',
  'scan.pasteTip':
    'Tip: Enter any skincare or cosmetic ingredients in INCI or any language. PoreCheck AI scores every ingredient dynamically.',
  'scan.stagePreparing': 'Preparing photo...',
  'scan.stageChecking': 'Checking ingredients...',
  'scan.stageFindingPhoto': 'Finding product photo...',
  'scan.ctaReading': 'Reading Label...',
  'scan.ctaVerifying': 'Verifying...',
  'scan.ctaAnalyze': 'Analyze Ingredients',
  'scan.ctaUnlockPro': 'Unlock Unlimited Scans with Pro',
  'scan.freeScansLeft': '{remaining} of {limit} free scans left',
  'scan.freeScansExhausted': 'All {limit} free scans used — upgrade to continue',
  'scan.upgradePill': 'Upgrade',
  'scan.defaultProductName': 'Scanned Product',
  'scan.errorNoIngredients':
    'No ingredients list found in this image. Please capture a clear photo of the INGREDIENTS label.',
  'scan.errorProcessImage':
    'Could not process this image. Please retake with a closer, well-lit photo of the ingredients list.',
  'scan.errorCameraDenied':
    'Camera permission denied. You can upload a photo from your gallery or paste ingredients manually.',
  'scan.errorCameraAccess':
    'Unable to access camera on this device. Try picking a photo from your gallery.',
  'scan.errorCapture':
    'Could not capture photo. Try again or pick an image from your gallery.',
  'scan.errorGallery': 'Could not open photo library on this device.',
  'scan.errorInvalidList': 'Invalid or unrecognized ingredients. Please check your list.',
  'scan.errorEmptyList': 'Please scan or enter at least one ingredient before analyzing.',
  'scan.errorAnalysisFailed':
    'Could not complete ingredient analysis. Please check your connection and try again.',
  'scan.errorUnrecognized':
    'Unrecognized or non-cosmetic ingredient(s): {names}. Please enter real skincare or cosmetic ingredients.',

  // Result
  'result.scannedJustNow': '{count} • Scanned just now',
  'result.ingredientOne': '{count} ingredient',
  'result.ingredientMany': '{count} ingredients',
  'result.saveLabel': 'Save to My Shelf',
  'result.removeLabel': 'Remove from My Shelf',
  'result.scannedProduct': 'SCANNED PRODUCT',
  'result.officialPhoto': 'Official product photo',
  'result.capturedPhoto': 'Captured photo',
  'result.outOf100': 'out of 100',
  'result.tailoredFor': 'Tailored for {skinType} skin & active triggers:',
  'result.verdictDanger': 'Not a great match',
  'result.verdictWarning': 'Use with caution',
  'result.verdictSafe': 'Great match',
  'result.badgeClogger': '{rating}/5 Pore Clogger',
  'result.badgeFungal': 'Fungal Trigger',
  'result.badgeIrritant': 'Irritant Risk',
  'result.badgeSafe': 'Safe',
  'result.badgePending': 'Pending',
  'result.reasonPending': 'Ingredient could not be verified yet.',
  'result.poreCloggerOne': '{count} Pore Clogger',
  'result.poreCloggerMany': '{count} Pore Cloggers',
  'result.fungalTriggerOne': '{count} Fungal Trigger',
  'result.fungalTriggerMany': '{count} Fungal Triggers',
  'result.irritantOne': '{count} Irritant',
  'result.irritantMany': '{count} Irritants',
  'result.safeCount': '{count} Safe',
  'result.watchOutTitle': 'Watch out ({count})',
  'result.tapInspect': 'Tap card to inspect →',
  'result.whyAffectsYou': 'Why it affects you: ',
  'result.allClearTitle': 'No triggers detected for your profile',
  'result.allClearBody':
    'None of the ingredients match your active pore-clogging, fungal acne, or irritation filters.',
  'result.safeTitle': 'Safe ({count})',
  'result.tapChip': 'Tap any chip',
  'result.emptySafe': 'No safe ingredients in this list.',
  'result.scanAnother': 'Scan Another Product',
  'result.disclaimer': 'PoreCheck clinical reference • Not medical advice.',

  // Ingredient detail modal
  'ingredient.eyebrow': 'INGREDIENT PROFILE',
  'ingredient.closeLabel': 'Close ingredient details',
  'ingredient.pending': 'Pending',
  'ingredient.translating': 'Translating details…',
  'ingredient.unavailableTitle': 'Ingredient Details Unavailable',
  'ingredient.unavailableBody':
    'Detailed clinical data for “{name}” is not loaded yet. Re-analyze the product with an active connection to score it dynamically with PoreCheck AI.',

  // Search
  'search.headline': 'Ingredient Search',
  'search.placeholder': 'Search any ingredient (e.g. bakuchiol, retinol, niacinamide)...',
  'search.clearLabel': 'Clear search',
  'search.aiLabel': 'Search with AI',
  'search.askAi': 'Ask AI: “{query}”',
  'search.analyzingTitle': 'Analyzing “{query}” with PoreCheck AI...',
  'search.analyzingBody':
    'Evaluating comedogenicity, fungal acne risk, irritation potential, and clinical benefits.',
  'search.inlineAsking': 'Asking PoreCheck AI about “{query}”...',
  'search.errorTitle': 'AI search unavailable',
  'search.retryAi': 'Retry with AI',
  'search.notFoundTitle': 'No cosmetic ingredient found',
  'search.notFoundBody':
    'This term does not look like a recognized skincare or cosmetic ingredient. Try another name or spelling.',
  'search.browsePopular': 'Browse popular ingredients',
  'search.emptyTitle': 'Search any ingredient',
  'search.emptyBody':
    'Type any skincare or cosmetic ingredient in any language (e.g. “bakuchiol”, “tranexamic acid”, “snail mucin”).',
  'search.analyzeWithAi': 'Analyze “{query}” with AI',
  'search.freeSearchesLeft': '{remaining} of {limit} free searches left',
  'search.freeSearchesExhausted': 'All {limit} free searches used — results are blurred',
  'search.limitLockedTitle': 'Free Search Limit Reached',
  'search.limitLockedBody':
    'You have used all {limit} free ingredient searches. Upgrade to PoreCheck Pro to reveal full clinical details and search unlimited ingredients.',
  'search.limitLockedCta': 'Unlock with PoreCheck Pro',

  // Shelf
  'shelf.headline': 'My Shelf',
  'shelf.productOne': '{count} product',
  'shelf.productMany': '{count} products',
  'shelf.summarySafe': '{safe} of {total} products are safe',
  'shelf.summarySwap': '{swap} need a swap',
  'shelf.filterAll': 'All ({count})',
  'shelf.filterAttention': 'Needs attention ({count})',
  'shelf.filterSafe': 'Safe ({count})',
  'shelf.statusSwap': 'Swap Recommended',
  'shelf.statusSafe': 'Skin Safe',
  'shelf.viewScan': 'View scan →',
  'shelf.emptyShelfTitle': 'Your shelf is empty',
  'shelf.emptyTitle': 'No products in this filter',
  'shelf.emptyBody':
    'Scan a new skincare label to see it scored and tracked on your shelf automatically.',
  'shelf.goToScan': 'Go to Scan',
  'shelf.editProduct': 'Edit product',
  'shelf.editModalTitle': 'Edit Product',
  'shelf.editBrandLabel': 'BRAND (OPTIONAL)',
  'shelf.editNameLabel': 'PRODUCT NAME',
  'shelf.editNameRequired': 'Please enter a product name.',

  // Profile
  'profile.headline': 'Profile',
  'profile.passport': 'Skin Passport',
  'profile.skinTypeEyebrow': 'SKIN TYPE',
  'profile.concernsEyebrow': 'CONCERNS',
  'profile.noConcerns': 'No active trigger filters',
  'profile.proTitle': 'PoreCheck Pro',
  'profile.proActiveYearly': 'Free trial active • Yearly',
  'profile.proActivePlan': 'Active • {plan} plan',
  'profile.proFree': '{scans}/{scanLimit} scans • {searches}/{searchLimit} searches left',
  'profile.manage': 'Manage',
  'profile.upgrade': 'Upgrade',
  'profile.language': 'Language',
  'profile.languageModalTitle': 'App Language',
  'profile.languageModalSubtitle':
    'Choose your preferred language for PoreCheck and AI ingredient explanations.',
  'profile.restore': 'Restore Purchases',
  'profile.restoreTitle': 'Restore Purchases',
  'profile.restoreActive': 'Your PoreCheck Pro membership is active on this device.',
  'profile.restoreNone': 'No active subscription was found for this account.',
  'profile.rate': 'Rate the app',
  'profile.privacy': 'Privacy and Terms',
  'profile.medical': 'Medical disclaimer',
  'profile.medicalTitle': 'Medical Disclaimer',
  'profile.medicalBody':
    'PoreCheck provides cosmetic ingredient reference scores for educational purposes only. It is not medical advice, diagnosis, or treatment. Always consult a qualified dermatologist for persistent skin conditions.',
  'profile.replay': 'Replay onboarding',
  'profile.clearData': 'Clear All Data',
  'profile.clearDataTitle': 'Clear All Data?',
  'profile.clearDataBody':
    'This permanently deletes your saved shelf products and resets your skin profile preferences on this device. Your free scan counter and subscription status will not be affected.',
  'profile.clearDataConfirm': 'Clear Data',
  'profile.clearDataDoneTitle': 'Data Cleared',
  'profile.clearDataDoneBody':
    'Your saved shelf products and skin profile preferences have been cleared from this device.',
  'profile.footer': 'PoreCheck v1.0 • No account needed',
  'profile.rateTitle': 'Enjoying PoreCheck?',
  'profile.rateThanks':
    'Thank you for rating PoreCheck {rating}/5! Your feedback helps us grow our clinical INCI dictionary.',
  'profile.ratePrompt': 'Tap a star to share your rating for PoreCheck.',
  'profile.rateSubmit': 'Submit Rating',
} as const;

export type TranslationKey = keyof typeof en;
export type TranslationDictionary = Record<TranslationKey, string>;
