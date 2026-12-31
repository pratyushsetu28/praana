/**
 * TimePickerModal — the scroll-wheel clock used for reminder times.
 * Extracted from the onboarding commitment step so Settings uses the same
 * picker instead of a grid of hour chips.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal, FlatList,
} from 'react-native';
import { YogaPalette } from '@/constants/theme';

const ITEM_H = 50;
const VISIBLE = 5;
const HOURS_12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINS_5 = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

function ScrollWheel({
  items, initial, onChanged, format, wheelWidth,
}: {
  items: number[];
  initial: number;
  onChanged: (val: number) => void;
  format: (v: number) => string;
  wheelWidth: number;
}) {
  const ref = useRef<FlatList>(null);

  useEffect(() => {
    const idx = items.indexOf(initial);
    if (idx >= 0 && ref.current) {
      setTimeout(() => {
        ref.current?.scrollToOffset({ offset: idx * ITEM_H, animated: false });
      }, 80);
    }
  }, []);

  return (
    <View style={{ width: wheelWidth, height: ITEM_H * VISIBLE, overflow: 'hidden' }}>
      <FlatList
        ref={ref}
        data={items}
        keyExtractor={(_, i) => String(i)}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_H}
        decelerationRate="fast"
        contentContainerStyle={{ paddingVertical: ITEM_H * 2 }}
        getItemLayout={(_, index) => ({ length: ITEM_H, offset: ITEM_H * index, index })}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.y / ITEM_H);
          const clamped = Math.max(0, Math.min(idx, items.length - 1));
          onChanged(items[clamped]);
        }}
        renderItem={({ item }) => (
          <View style={{ height: ITEM_H, justifyContent: 'center', alignItems: 'center' }}>
            <Text style={{ fontSize: 22, color: YogaPalette.text, fontWeight: '600' }}>
              {format(item)}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

export function to24Hour(h12: number, ampm: 'AM' | 'PM'): number {
  if (ampm === 'AM') return h12 === 12 ? 0 : h12;
  return h12 === 12 ? 12 : h12 + 12;
}

export function from24Hour(h24: number): { hour: number; ampm: 'AM' | 'PM' } {
  const ampm: 'AM' | 'PM' = h24 < 12 ? 'AM' : 'PM';
  const hour = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour, ampm };
}

export default function TimePickerModal({
  visible, initialHour24, initialMinute = 0, onCancel, onConfirm, confirmLabel = 'Set Reminder',
}: {
  visible: boolean;
  initialHour24: number;
  initialMinute?: number;
  onCancel: () => void;
  onConfirm: (hour24: number, minute: number) => void;
  confirmLabel?: string;
}) {
  const init = from24Hour(initialHour24);
  const [hour, setHour] = useState(init.hour);
  const [minute, setMinute] = useState(initialMinute);
  const [ampm, setAmPm] = useState<'AM' | 'PM'>(init.ampm);

  // Re-sync whenever the sheet is reopened
  useEffect(() => {
    if (!visible) return;
    const v = from24Hour(initialHour24);
    setHour(v.hour);
    setAmPm(v.ampm);
    setMinute(initialMinute);
  }, [visible, initialHour24, initialMinute]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <View style={S.overlay}>
        <View style={S.modal}>
          <Text style={S.modalTitle}>Set reminder time</Text>

          <View style={S.wheelsRow}>
            <View style={S.highlightBar} pointerEvents="none" />

            <ScrollWheel
              items={HOURS_12}
              initial={hour}
              onChanged={setHour}
              format={(v) => String(v)}
              wheelWidth={56}
            />
            <Text style={S.colon}>:</Text>
            <ScrollWheel
              items={MINS_5}
              initial={minute}
              onChanged={setMinute}
              format={(v) => String(v).padStart(2, '0')}
              wheelWidth={56}
            />

            <View style={S.ampmCol}>
              {(['AM', 'PM'] as const).map(v => (
                <TouchableOpacity
                  key={v}
                  style={[S.ampmBtn, ampm === v && S.ampmBtnOn]}
                  onPress={() => setAmPm(v)}
                  activeOpacity={0.8}
                >
                  <Text style={[S.ampmLabel, ampm === v && S.ampmLabelOn]}>{v}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <TouchableOpacity
            style={S.setBtn}
            onPress={() => onConfirm(to24Hour(hour, ampm), minute)}
            activeOpacity={0.85}
          >
            <Text style={S.setBtnText}>{confirmLabel}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={S.cancelBtn} onPress={onCancel} activeOpacity={0.7}>
            <Text style={S.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const S = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modal: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingTop: 24, paddingHorizontal: 24, paddingBottom: 32,
  },
  modalTitle: {
    fontSize: 17, fontWeight: '600', color: YogaPalette.text,
    textAlign: 'center', marginBottom: 12,
  },
  wheelsRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, marginBottom: 16,
  },
  highlightBar: {
    position: 'absolute', left: 0, right: 0,
    height: ITEM_H, top: ITEM_H * 2,
    backgroundColor: YogaPalette.bgSubtle, borderRadius: 12,
  },
  colon: { fontSize: 22, fontWeight: '700', color: YogaPalette.text, marginHorizontal: 2 },
  ampmCol: { marginLeft: 14, gap: 8 },
  ampmBtn: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10,
    backgroundColor: YogaPalette.bgSubtle,
  },
  ampmBtnOn: { backgroundColor: YogaPalette.text },
  ampmLabel: { fontSize: 14, fontWeight: '600', color: YogaPalette.textSoft },
  ampmLabelOn: { color: '#FFFFFF' },
  setBtn: {
    paddingVertical: 16, borderRadius: 14,
    backgroundColor: YogaPalette.text, alignItems: 'center',
  },
  setBtnText: { fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
  cancelBtn: { paddingVertical: 14, alignItems: 'center' },
  cancelText: { fontSize: 15, color: YogaPalette.textMuted },
});
