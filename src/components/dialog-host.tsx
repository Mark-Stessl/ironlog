import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Sheet } from '@/components/sheet';
import { Button, text } from '@/components/ui';
import { registerDialogHost, type DialogOptions } from '@/lib/dialog';
import { C, F, R, S } from '@/lib/theme';

type Open = DialogOptions & { id: number; resolve: (result: boolean | string) => void };

const TONE = {
  default: { color: C.accent, bg: C.accentDim },
  success: { color: C.good, bg: C.goodDim },
  danger: { color: C.danger, bg: 'rgba(255,69,58,0.14)' },
  gold: { color: C.gold, bg: 'rgba(233,190,88,0.14)' },
} as const;

/** Shows the cards requested through `confirm()` / `notify()` in lib/dialog. Mount once. */
export function DialogHost() {
  const [open, setOpen] = useState<Open | null>(null);

  useEffect(() => {
    let id = 0;
    return registerDialogHost((req) => setOpen({ ...req, id: ++id }));
  }, []);

  const close = (result: boolean | string) => {
    if (!open) return;
    open.resolve(result);
    setOpen(null);
  };

  // Keyboard on desktop: Enter confirms, Escape cancels.
  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(false);
      if (e.key === 'Enter' && !open.choices) close(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!open) return null;
  const tone = TONE[open.tone ?? 'default'];
  const single = !open.cancelLabel;

  return (
    <Sheet key={open.id} inline onClose={() => close(false)}>
      {(slide) => (
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={styles.card} accessibilityRole="alert">
          <View style={[styles.icon, { backgroundColor: tone.bg }]}>
            <Ionicons
              name={open.icon ?? (open.tone === 'danger' ? 'warning-outline' : 'information')}
              size={20}
              color={tone.color}
            />
          </View>
          <Text style={[text.title, { fontSize: 22 }]}>{open.title}</Text>
          {open.message ? <Text style={[text.body, { color: C.textDim }]}>{open.message}</Text> : null}

          {open.details?.length ? (
            <View style={styles.details}>
              {open.details.map((d, i) => (
                <View key={d.label} style={[styles.detail, i > 0 && styles.detailLine]}>
                  <Text style={text.faint}>{d.label}</Text>
                  <Text style={styles.detailValue}>{d.value}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {open.items?.length ? (
            <View style={{ gap: 6, marginTop: 2 }}>
              {open.items.map((item, i) => (
                <Animated.View
                  key={i}
                  entering={FadeIn.delay(80 + i * 70).duration(220)}
                  style={styles.item}>
                  <Ionicons name={item.icon ?? 'trophy'} size={15} color={tone.color} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={text.strong}>{item.title}</Text>
                    {item.detail ? <Text style={text.faint}>{item.detail}</Text> : null}
                  </View>
                </Animated.View>
              ))}
            </View>
          ) : null}

          {open.note ? (
            <View style={styles.note}>
              <Ionicons name="alert-circle-outline" size={15} color={C.gold} />
              <Text style={[text.dim, { color: C.gold, flex: 1 }]}>{open.note}</Text>
            </View>
          ) : null}

          {open.choices ? (
            <View style={{ gap: S.sm, marginTop: S.md }}>
              {open.choices.map((c) => (
                <Button
                  key={c.value}
                  label={c.label}
                  icon={c.icon}
                  kind={c.primary ? 'primary' : 'secondary'}
                  onPress={() => slide(() => close(c.value))}
                />
              ))}
              <Button label={open.cancelLabel ?? 'Cancel'} kind="ghost" onPress={() => slide(() => close(false))} />
            </View>
          ) : (
            <View style={styles.actions}>
              <Button
                label={open.confirmLabel}
                kind="primary"
                onPress={() => slide(() => close(true))}
                style={
                  open.tone === 'danger'
                    ? { backgroundColor: 'rgba(255,69,58,0.9)' }
                    : open.tone === 'success'
                      ? { backgroundColor: C.good }
                      : open.tone === 'gold'
                        ? { backgroundColor: C.gold }
                        : undefined
                }
              />
              {!single ? (
                <Button label={open.cancelLabel!} kind="secondary" onPress={() => slide(() => close(false))} />
              ) : null}
            </View>
          )}
        </ScrollView>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  card: { gap: S.sm },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  details: {
    flexDirection: 'row',
    marginTop: 4,
    borderRadius: R.md,
    backgroundColor: C.cardHi,
  },
  detail: { flex: 1, gap: 2, paddingVertical: 10, paddingHorizontal: S.md },
  detailLine: { borderLeftWidth: 1, borderLeftColor: C.sep },
  detailValue: { color: C.text, fontFamily: F.displaySemi, fontSize: 15, fontVariant: ['tabular-nums'] },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: R.md,
    backgroundColor: 'rgba(233,190,88,0.08)',
  },
  actions: { gap: S.sm, marginTop: S.md },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: S.md,
    borderRadius: R.md,
    backgroundColor: C.cardHi,
  },
});
