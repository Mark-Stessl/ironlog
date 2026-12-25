import Ionicons from '@expo/vector-icons/Ionicons';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { Slider } from '@/components/slider';
import { Button, IconButton, text, type IconName } from '@/components/ui';
import { setSetting } from '@/lib/db';
import { sound, type SoundName } from '@/lib/sound';
import { C, F, S } from '@/lib/theme';

const PREVIEWS: { name: SoundName; label: string; icon: IconName }[][] = [
  [
    { name: 'record', label: 'Record', icon: 'trophy-outline' },
    { name: 'rest', label: 'Rest over', icon: 'timer-outline' },
    { name: 'complete', label: 'Finish', icon: 'flag-outline' },
  ],
  [
    { name: 'foodAdd', label: 'Add food', icon: 'restaurant-outline' },
    { name: 'water', label: 'Water', icon: 'water-outline' },
    { name: 'foodGoal', label: 'Goal', icon: 'checkmark-circle-outline' },
  ],
];

/** Speaker button that opens the sound settings: on/off, volume and previews (all remembered). */
export function SoundToggle({ size, framed, tint }: { size?: number; framed?: boolean; tint?: string } = {}) {
  const db = useSQLiteContext();
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(sound.isEnabled());
  const [volume, setVolume] = useState(sound.getVolume());
  useEffect(() => sound.subscribe(setOn), []);
  const lastPreview = useRef(0);

  const icon =
    !on || volume === 0 ? 'volume-mute-outline' : volume < 0.4 ? 'volume-low-outline' : 'volume-medium-outline';

  const changeVolume = (v: number) => {
    setVolume(v);
    sound.setVolume(v);
  };
  const saveVolume = (v: number) => {
    setSetting(db, 'sound_volume', v.toFixed(2));
    // A short preview at the new level (not more than every half second).
    if (on && Date.now() - lastPreview.current > 500) {
      lastPreview.current = Date.now();
      sound.play('rest');
    }
  };
  const toggle = (next: boolean) => {
    sound.setEnabled(next);
    setSetting(db, 'sound', next ? '1' : '0');
  };

  return (
    <>
        {framed ? (
          // A round button with a soft ring, so it reads as a control and shows on/off at a glance.
          <Pressable
            onPress={() => setOpen(true)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Sound settings, ${on ? `on, volume ${Math.round(volume * 100)} percent` : 'off'}`}
            style={({ pressed }) => [
              styles.framed,
              on ? styles.framedOn : styles.framedOff,
              pressed && { transform: [{ scale: 0.94 }], opacity: 0.85 },
            ]}>
            <Ionicons name={icon} size={size ?? 24} color={on ? C.accent : C.textFaint} />
          </Pressable>
        ) : (
          <IconButton
            icon={icon}
            label="Sound settings"
            size={size}
            color={on ? (tint ?? C.textDim) : C.textFaint}
            onPress={() => setOpen(true)}
          />
        )}
        {open ? (
          <Sheet
            onClose={() => setOpen(false)}
            header={
              <View style={styles.head}>
                <View style={styles.icon}>
                  <Ionicons name="musical-notes-outline" size={18} color={C.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={text.headline}>Sound effects</Text>
                  <Text style={text.faint}>Workouts and food, all soft. Plays along with your music.</Text>
                </View>
              </View>
            }>
            {(close) => (
              <>

              <View style={styles.row}>
                <Text style={text.strong}>Sounds</Text>
                <Switch
                  value={on}
                  onValueChange={toggle}
                  trackColor={{ false: C.cardHi, true: C.accent }}
                  thumbColor="#FFFFFF"
                  {...({ activeThumbColor: '#FFFFFF' } as object)}
                />
              </View>

              <View style={[{ gap: 4 }, !on && { opacity: 0.4 }]} pointerEvents={on ? 'auto' : 'none'}>
                <View style={styles.row}>
                  <Text style={text.strong}>Volume</Text>
                  <Text style={styles.percent}>{Math.round(volume * 100)}%</Text>
                </View>
                <View style={styles.sliderRow}>
                  <Ionicons name="volume-low-outline" size={16} color={C.textFaint} />
                  <View style={{ flex: 1 }}>
                    <Slider value={volume} onChange={changeVolume} onRelease={saveVolume} label="Sound effects volume" />
                  </View>
                  <Ionicons name="volume-high-outline" size={16} color={C.textFaint} />
                </View>

                <Text style={[text.label, { marginTop: S.md, marginBottom: 6 }]}>Preview</Text>
                {PREVIEWS.map((row, i) => (
                  <View key={i} style={[styles.previews, i > 0 && { marginTop: 6 }]}>
                    {row.map((p) => (
                      <Button
                        key={p.name}
                        label={p.label}
                        icon={p.icon}
                        small
                        onPress={() => sound.play(p.name)}
                        style={{ flex: 1 }}
                      />
                    ))}
                  </View>
                ))}
              </View>

              <Button label="Done" kind="primary" onPress={() => close()} style={{ marginTop: S.lg }} />
            </>
          )}
        </Sheet>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  framed: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  framedOn: { backgroundColor: C.cardHi },
  framedOff: { backgroundColor: C.cardHi },
  head: { flexDirection: 'row', gap: S.md, alignItems: 'flex-start', marginBottom: S.sm },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.accentDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  percent: { color: C.accent, fontFamily: F.semi, fontSize: 13, fontVariant: ['tabular-nums'] },
  sliderRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  previews: { flexDirection: 'row', gap: S.sm },
});
