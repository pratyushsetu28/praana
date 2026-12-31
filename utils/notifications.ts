import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function registerForPushNotifications(): Promise<string | null> {


  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('practice', {
      name: 'Practice Reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: 'default',
    });
  }

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  // Daily reminders are local: no APNs token or EAS project is needed.
  if (!Device.isDevice || !projectId) return null;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });

  // Save token to Supabase profile
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    await supabase
      .from('profiles')
      .update({ push_token: token })
      .eq('id', user.id);
  }

  return token;
}

/**
 * Gentle, unhurried invitations — never a task or a nag.
 * Shared by the scheduled reminder and the "send a test" action.
 */
export function reminderBody(dayNumber?: number): string {
  // Short quotes from teachers and the sutras — a moment of wisdom, not a nag.
  const QUOTES = [
    'When the breath is calm, the mind is still.',
    'The quality of our breath expresses our inner feelings.',
    'Breath is the bridge that connects life to consciousness.',
    'Conscious breathing is my anchor.',
    'The pose begins when you want to leave it.',
    'Steady and comfortable — sthira sukham.',
    'Yoga is the stilling of the fluctuations of the mind.',
    'You are the entire ocean in a drop.',
    'Inhale the present. Exhale the rest.',
    'Slow the breath, slow the mind.',
    'Each exhale is a small letting go.',
    'The breath you are taking is the only one you need.',
  ];
  const quote = QUOTES[Math.floor(Math.random() * QUOTES.length)];
  return dayNumber ? `Day ${dayNumber} · ${quote}` : quote;
}

export async function scheduleDailyReminder(hour: number, dayNumber?: number) {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new Error('Invalid reminder hour');
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') throw new Error('Enable notifications in Settings to receive reminders.');
  await Notifications.cancelAllScheduledNotificationsAsync();

  const body = reminderBody(dayNumber);

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Praana',
      body,
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute: 0,
    },
  });
}

export async function cancelAllReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
