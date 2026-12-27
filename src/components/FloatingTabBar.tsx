import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n, type TranslationKey } from '../i18n';
import { COLORS, RADIUS, SHADOW, SPACING } from '../theme/theme';

const TAB_LABEL_KEYS: Record<string, TranslationKey> = {
  Scan: 'tabs.scan',
  Search: 'tabs.search',
  Shelf: 'tabs.shelf',
  Routine: 'tabs.routine',
  Profile: 'tabs.profile',
};

const TAB_ICONS: Record<
  string,
  { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }
> = {
  Scan: { active: 'scan', inactive: 'scan-outline' },
  Search: { active: 'search', inactive: 'search-outline' },
  Shelf: { active: 'bookmark', inactive: 'bookmark-outline' },
  Routine: { active: 'time', inactive: 'time-outline' },
  Profile: { active: 'person', inactive: 'person-outline' },
};

export const FloatingTabBar: React.FC<BottomTabBarProps> = ({
  state,
  descriptors,
  navigation,
}) => {
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const activeRouteName = state.routes[state.index]?.name ?? 'Scan';
  const isDarkTheme = activeRouteName === 'Scan';

  return (
    <View
      style={[
        styles.outerWrap,
        {
          backgroundColor: isDarkTheme ? COLORS.forestBg : COLORS.creamBg,
          paddingBottom: Math.max(insets.bottom, Platform.OS === 'web' ? 12 : 10),
        },
      ]}
    >
      <View
        style={[
          styles.barContainer,
          isDarkTheme ? styles.barDark : styles.barLight,
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const labelKey = TAB_LABEL_KEYS[route.name];
          const label = labelKey
            ? t(labelKey)
            : typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : options.title !== undefined
                ? options.title
                : route.name;

          const isFocused = state.index === index;
          const iconSet = TAB_ICONS[route.name] ?? {
            active: 'ellipse',
            inactive: 'ellipse-outline',
          };

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          const activeColor = isDarkTheme ? '#7EE2BC' : COLORS.textOnDark;
          const inactiveColor = isDarkTheme
            ? COLORS.textOnDarkMuted
            : COLORS.textSecondary;

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              activeOpacity={0.85}
              onPress={onPress}
              onLongPress={onLongPress}
              style={[
                styles.tabItem,
                isFocused &&
                  (isDarkTheme ? styles.tabActiveDark : styles.tabActiveLight),
              ]}
            >
              <Ionicons
                name={isFocused ? iconSet.active : iconSet.inactive}
                size={19}
                color={isFocused ? activeColor : inactiveColor}
              />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={[
                  styles.tabLabel,
                  { color: isFocused ? activeColor : inactiveColor },
                  isFocused && styles.tabLabelActive,
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    paddingHorizontal: SPACING.lg,
    paddingTop: 6,
  },
  barContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: RADIUS.xxl,
    borderWidth: 1,
    padding: 5,
  },
  barDark: {
    backgroundColor: COLORS.forestViewfinder,
    borderColor: COLORS.forestBorder,
  },
  barLight: {
    backgroundColor: COLORS.cardWhite,
    borderColor: COLORS.borderLight,
    ...SHADOW,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 2,
    borderRadius: RADIUS.xl,
    gap: 2,
  },
  tabActiveDark: {
    backgroundColor: '#1B4E3B',
  },
  tabActiveLight: {
    backgroundColor: COLORS.forestCard,
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  tabLabelActive: {
    fontWeight: '700',
  },
});
