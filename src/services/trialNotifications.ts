import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

export const TRIAL_REMINDER_DELAY_SECONDS = 48 * 60 * 60; // 48 hours (Day 2)

if (Platform.OS !== 'web') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Ignore handler setup failures in unsupported environments.
  }
}

/**
 * Cancels all scheduled local notifications (used when a user cancels,
 * re-purchases, expires, or clears local app data).
 */
export async function cancelTrialReminderNotifications(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Ignore notification cancellation failures.
  }
}

/**
 * Clears any prior scheduled reminders, requests notification permission,
 * and schedules a single local reminder exactly 48 hours (Day 2) after
 * starting the 3-day free trial. Never throws so a completed purchase
 * is never blocked by notification permissions or platform errors.
 */
export async function scheduleAnnualTrialReminder(params?: {
  title?: string;
  body?: string;
}): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();

    const permission = await Notifications.requestPermissionsAsync();
    const granted = permission.granted || permission.status === 'granted';
    if (!granted) return false;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: params?.title || 'PoreCheck Pro',
        body:
          params?.body ||
          'Your 3-day free trial ends tomorrow. Manage or cancel anytime in App Store settings.',
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: TRIAL_REMINDER_DELAY_SECONDS,
        repeats: false,
      },
    });
    return true;
  } catch {
    return false;
  }
}
