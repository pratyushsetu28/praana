import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { Tabs } from 'expo-router';
import { YogaPalette } from '@/constants/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';

const WELCOME_SEEN_KEY = 'welcome_shown';

export default function TabLayout() {
  const [showWelcome, setShowWelcome] = useState(false);

  // Show welcome once for new users
  useEffect(() => {
    AsyncStorage.getItem(WELCOME_SEEN_KEY).then(v => {
      if (!v) setShowWelcome(true);
    });
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: '#FFFFFF',
            borderTopColor: YogaPalette.border,
            borderTopWidth: 1,
            elevation: 0,
            shadowColor: '#000',
            shadowOpacity: 0.04,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: -2 },
          },
          tabBarActiveTintColor: YogaPalette.sage,
          tabBarInactiveTintColor: YogaPalette.textMuted,
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Today',
            tabBarIcon: ({ color }) => <TabIcon name="◉" color={color} />,
          }}
        />
        <Tabs.Screen
          name="learn"
          options={{ href: null }}
        />
        <Tabs.Screen
          name="plan"
          options={{
            title: 'Plan',
            tabBarIcon: ({ color }) => <TabIcon name="◈" color={color} />,
          }}
        />
        <Tabs.Screen
          name="poses"
          options={{
            title: 'Asanas',
            tabBarIcon: ({ color }) => <TabIcon name="✦" color={color} />,
          }}
        />
        <Tabs.Screen
          name="journal"
          options={{
            title: 'Journal',
            tabBarIcon: ({ color }) => <TabIcon name="✎" color={color} />,
          }}
        />
        <Tabs.Screen
          name="history"
          options={{ href: null }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: 'Settings',
            tabBarIcon: ({ color }) => <TabIcon name="⚙" color={color} />,
          }}
        />
      </Tabs>

      {/* Welcome modal — shown once for new users */}
      <Modal visible={showWelcome} transparent animationType="fade">
        <View style={S.modalOverlay}>
          <View style={S.modalCard}>
            <Text style={S.modalEmoji}>🧘</Text>
            <Text style={S.modalTitle}>Welcome to Praana</Text>
            <Text style={S.modalSub}>Free, forever</Text>

            <View style={S.modalFeatures}>
              <Text style={S.modalFeature}>✦  6 guided pranayamas with voice coaching</Text>
              <Text style={S.modalFeature}>✦  30-day plan based on your wellness goals</Text>
              <Text style={S.modalFeature}>✦  Mood journal & practice streaks</Text>
              <Text style={S.modalFeature}>✦  Ambient bansuri music for meditation</Text>
            </View>

            <TouchableOpacity
              style={S.modalBtn}
              activeOpacity={0.8}
              onPress={() => {
                AsyncStorage.setItem(WELCOME_SEEN_KEY, 'true');
                setShowWelcome(false);
              }}
            >
              <Text style={S.modalBtnText}>See today&apos;s practice</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function TabIcon({ name, color }: { name: string; color: string }) {
  return <Text style={{ fontSize: 18, color }}>{name}</Text>;
}

const S = StyleSheet.create({
  // Welcome modal
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', alignItems: 'center', padding: 24,
  },
  modalCard: {
    backgroundColor: '#FFFFFF', borderRadius: 24, padding: 32,
    width: '100%', maxWidth: 340, alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 }, elevation: 10,
  },
  modalEmoji: { fontSize: 48, marginBottom: 12 },
  modalTitle: { fontSize: 24, fontWeight: '300', color: YogaPalette.text, letterSpacing: 2, marginBottom: 4 },
  modalSub: { fontSize: 15, color: YogaPalette.sage, fontWeight: '600', marginBottom: 20 },
  modalFeatures: { alignSelf: 'stretch', marginBottom: 16 },
  modalFeature: { fontSize: 13, color: YogaPalette.text, lineHeight: 22, paddingLeft: 4 },
  modalBtn: {
    backgroundColor: YogaPalette.sage, borderRadius: 14,
    paddingHorizontal: 32, paddingVertical: 14, width: '100%', alignItems: 'center',
  },
  modalBtnText: { fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
});
