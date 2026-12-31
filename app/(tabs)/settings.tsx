import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Switch, Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Constants from 'expo-constants';
import { YogaPalette } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { getProfile, clearProfile, clearAllLocalData } from '@/utils/planStorage';
import * as Notifications from 'expo-notifications';
import { scheduleDailyReminder, cancelAllReminders } from '@/utils/notifications';
import TimePickerModal from '@/components/TimePickerModal';
import { supabase } from '@/utils/supabase';
import {
  getReminderHour, setReminderHour, hourForPreferredTime, formatHour,
  isGuest, setGuest,
} from '@/utils/preferences';

export default function SettingsScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [notificationsOn, setNotificationsOn] = useState(false);
  const [preferredTime, setPreferredTime] = useState<string>('morning');
  const [reminderHour, setHour] = useState<number>(7);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [guest, setGuestState] = useState(false);

  useEffect(() => {
    getProfile().then(async p => {
      if (p) setPreferredTime(p.preferredTime);
      // An explicitly chosen hour wins; otherwise fall back to the onboarding bucket.
      setGuestState(await isGuest().catch(() => false));
      const saved = await getReminderHour();
      setHour(saved ?? hourForPreferredTime(p?.preferredTime));
      // Reflect reality: a user who skipped the reminder has none scheduled.
      const scheduled = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
      setNotificationsOn((scheduled?.length ?? 0) > 0);
    });
  }, []);

  const displayName = user?.user_metadata?.display_name
    || user?.user_metadata?.full_name
    || user?.phone
    || user?.email
    || 'Practitioner';

  const initials = displayName
    .split(' ')
    .map((w: string) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const toggleNotifications = useCallback(async (val: boolean) => {
    try {
      if (val) await scheduleDailyReminder(reminderHour);
      else await cancelAllReminders();
      setNotificationsOn(val);
      if (user) {
        const { error } = await supabase.from('profiles')
          .update({ notifications_enabled: val }).eq('id', user.id);
        if (error) console.warn('Reminder preference could not sync:', error.message);
      }
    } catch (error: any) {
      Alert.alert('Reminders unavailable', error.message);
    }
  }, [reminderHour, user]);

  const handleRetakeAssessment = () => {
    Alert.alert(
      'Retake Assessment',
      'This will reset your profile and plan. Your journal and session history will be kept.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Retake',
          style: 'destructive',
          onPress: async () => {
            await clearProfile();
            router.replace('/onboarding/welcome');
          },
        },
      ],
    );
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await setGuest(false).catch(() => {});
          await signOut();
          router.replace('/auth/login');
        },
      },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'This permanently deletes your profile, journal, sessions and streaks on this device and on our servers. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // 1. Server side: the Edge Function verifies our JWT and deletes
              //    both the profile row and the auth user itself (the latter
              //    needs a service-role key that can't live in the app).
              if (user) {
                const { error } = await supabase.functions.invoke('delete-account', {
                  method: 'POST',
                });
                if (error) {
                  throw error;
                }
              }
              // 2. Stop any scheduled reminders.
              await cancelAllReminders().catch(() => {});
              // 3. Everything on this device — journal, sessions, streaks, prefs.
              await clearAllLocalData();
              // 4. Finally drop the session.
              await signOut();
              router.replace('/auth/login');
            } catch (e: any) {
              Alert.alert(
                'Could not delete account',
                `${e?.message ?? 'Something went wrong.'} Your data was not deleted — please try again.`,
              );
            }
          },
        },
      ],
    );
  };

  const chooseHour = useCallback(async (h: number) => {
    setHour(h);
    await setReminderHour(h);
    setShowTimePicker(false);
    if (notificationsOn) await scheduleDailyReminder(h);
  }, [notificationsOn]);

  const Row = ({ label, value, onPress }: { label: string; value?: string; onPress?: () => void }) => (
    <TouchableOpacity style={S.row} onPress={onPress} disabled={!onPress} activeOpacity={onPress ? 0.7 : 1}>
      <Text style={S.rowLabel}>{label}</Text>
      {value && <Text style={S.rowValue}>{value}</Text>}
      {onPress && <Text style={S.rowArrow}>{'>'}</Text>}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={S.container}>
      <ScrollView contentContainerStyle={S.scroll}>
        <Text style={S.title}>Settings</Text>

        {/* Profile card */}
        <Animated.View entering={FadeInDown.duration(300)} style={S.profileCard}>
          <View style={S.avatar}>
            <Text style={S.avatarText}>{initials}</Text>
          </View>
          <View style={S.profileInfo}>
            <Text style={S.profileName}>{guest ? 'Practising as guest' : displayName}</Text>
            {user?.phone && <Text style={S.profileSub}>{user.phone}</Text>}
            {user?.email && <Text style={S.profileSub}>{user.email}</Text>}
          </View>
          <View style={S.freeBadge}>
            <Text style={S.freeBadgeText}>Free</Text>
          </View>
        </Animated.View>

        {/* Practice */}
        <Text style={S.section}>Practice</Text>
        <View style={S.card}>
          <Row label="Your journey" onPress={() => router.push('/(tabs)/history')} />
          <Row label="Read about you" onPress={() => router.push('/about-you')} />
          <Row label="Preferred time" value={preferredTime} />
          <Row label="Retake assessment" onPress={handleRetakeAssessment} />
        </View>

        {/* Notifications */}
        <Text style={S.section}>Notifications</Text>
        <View style={S.card}>
          <View style={S.row}>
            <Text style={S.rowLabel}>Daily reminder</Text>
            <Switch
              value={notificationsOn}
              onValueChange={toggleNotifications}
              trackColor={{ true: YogaPalette.sage, false: YogaPalette.bgDeep }}
              thumbColor="#FFF"
            />
          </View>

          {notificationsOn && (
            <>
              <TouchableOpacity
                style={S.row}
                activeOpacity={0.7}
                onPress={() => setShowTimePicker(true)}
              >
                <Text style={S.rowLabel}>Remind me at</Text>
                <Text style={S.rowValue}>{formatHour(reminderHour)}</Text>
                <Text style={S.rowArrow}>{'>'}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Account */}
        <Text style={S.section}>Account</Text>
        <View style={S.card}>
          {guest ? (
            <Row
              label="Sign in to back up"
              onPress={async () => { await setGuest(false); router.replace('/auth/login'); }}
            />
          ) : (
            <Row label="Sign out" onPress={handleSignOut} />
          )}
          <Row label={guest ? 'Erase all my data' : 'Delete account'} onPress={handleDeleteAccount} />
        </View>

        <TimePickerModal
          visible={showTimePicker}
          initialHour24={reminderHour}
          onCancel={() => setShowTimePicker(false)}
          onConfirm={(h) => chooseHour(h)}
        />

        <Text style={S.version}>
          Praana v{Constants.expoConfig?.version ?? '1.0.0'}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const S = StyleSheet.create({
  container: { flex: 1, backgroundColor: YogaPalette.bg },
  scroll: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '300', color: YogaPalette.text, letterSpacing: 2, marginBottom: 24 },
  profileCard: {
    flexDirection: 'row', alignItems: 'center', padding: 16,
    backgroundColor: YogaPalette.bgSubtle, borderRadius: 16, marginBottom: 28,
  },
  avatar: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: YogaPalette.sage,
    alignItems: 'center', justifyContent: 'center', marginRight: 14,
  },
  avatarText: { color: '#FFF', fontSize: 18, fontWeight: '600' },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 17, fontWeight: '600', color: YogaPalette.text, marginBottom: 2 },
  profileSub: { fontSize: 13, color: YogaPalette.textMuted },
  freeBadge: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8,
    backgroundColor: YogaPalette.bgDeep,
  },
  freeBadgeText: { fontSize: 12, fontWeight: '600', color: YogaPalette.textMuted },
  section: { fontSize: 13, fontWeight: '600', color: YogaPalette.textMuted, marginBottom: 8, marginLeft: 4, textTransform: 'uppercase', letterSpacing: 1 },
  card: {
    backgroundColor: YogaPalette.bgSubtle, borderRadius: 14, marginBottom: 24, overflow: 'hidden',
  },

  row: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16,
    borderBottomWidth: 0.5, borderBottomColor: YogaPalette.border,
  },
  rowLabel: { flex: 1, fontSize: 15, color: YogaPalette.text },
  rowValue: { fontSize: 14, color: YogaPalette.textMuted, marginRight: 8 },
  rowArrow: { fontSize: 16, color: YogaPalette.textMuted },
  version: { textAlign: 'center', fontSize: 12, color: YogaPalette.textMuted, marginTop: 20 },
});
