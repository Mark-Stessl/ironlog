import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glow } from '@/components/glow';
import { C, F, R, S, useIsDesktop } from '@/lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Pressable state incl. mouse hover (react-native-web reports `hovered`). */
type PressState = PressableStateCallbackType & { hovered?: boolean };

// ── Motion ──────────────────────────────────────────────────────────────

/**
 * Web: lets a pressed button ease down and back instead of jumping. Put it in the
 * style of anything you press. (The phone app's pressables stay instant.)
 */
export const pressable = (
  Platform.OS === 'web'
    ? {
        transitionProperty: 'transform, opacity, background-color',
        transitionDuration: '160ms',
        transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
      }
    : null
) as ViewStyle | null;

/** The look of something being held down. */
export const down: ViewStyle = { transform: [{ scale: 0.97 }], opacity: 0.85 };

// ── Text ────────────────────────────────────────────────────────────────

export const text = StyleSheet.create({
  largeTitle: { color: C.text, fontFamily: F.display, fontSize: 34, letterSpacing: -0.9, lineHeight: 41 },
  title: { color: C.text, fontFamily: F.display, fontSize: 24, letterSpacing: -0.5 },
  headline: { color: C.text, fontFamily: F.display, fontSize: 20, letterSpacing: -0.4 },
  h2: { color: C.text, fontFamily: F.displaySemi, fontSize: 17, letterSpacing: -0.3 },
  body: { color: C.text, fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  strong: { color: C.text, fontFamily: F.semi, fontSize: 15, letterSpacing: -0.1 },
  dim: { color: C.textDim, fontFamily: F.regular, fontSize: 14 },
  faint: { color: C.textFaint, fontFamily: F.regular, fontSize: 13 },
  label: { color: C.textFaint, fontFamily: F.semi, fontSize: 13 },
  num: { color: C.text, fontFamily: F.displaySemi, fontSize: 17, fontVariant: ['tabular-nums'] },
});

// ── Layout ──────────────────────────────────────────────────────────────

/** Scrollable page with even padding; wider on desktop. */
export function Page({
  children,
  maxWidth = 760,
  scroll = true,
  topInset = false,
  glow,
  contentStyle,
  onScroll,
}: {
  children: ReactNode;
  maxWidth?: number;
  scroll?: boolean;
  /** Pad for the status bar (pages without a navigation header). */
  topInset?: boolean;
  /** Soft light at the top of the page. */
  glow?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
}) {
  const desktop = useIsDesktop();
  const insets = useSafeAreaInsets(); // tab pages have no header, so keep clear of the status bar
  const inner = (
    <View
      style={[
        { width: '100%', maxWidth, alignSelf: 'center', gap: S.md },
        desktop
          ? { paddingHorizontal: 40, paddingTop: 32 + insets.top, paddingBottom: 64 }
          : { padding: S.lg, paddingTop: S.lg + (topInset ? insets.top : 0), paddingBottom: 48 },
        contentStyle,
      ]}>
      {children}
    </View>
  );
  return (
    <View style={{ flex: 1 }}>
      {glow ? <Glow /> : null}
      {scroll ? (
        <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" onScroll={onScroll} scrollEventThrottle={32}>
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </View>
  );
}

/**
 * For pages with a large title: once it has scrolled away, a small title bar
 * fades in at the top, as in iPhone apps. Put `bar` next to the scroll view and
 * give the scroll view `onScroll`.
 */
export function useCompactTitle(title: string) {
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();
  const shown = useSharedValue(0);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = e.nativeEvent.contentOffset.y > 56 ? 1 : 0;
    if (shown.value !== next) shown.value = next;
  };
  const style = useAnimatedStyle(() => ({ opacity: withTiming(shown.value, { duration: 180 }) }));
  const bar = desktop ? null : (
    <Animated.View
      pointerEvents="none"
      aria-hidden
      style={[styles.compactBar, { paddingTop: insets.top, height: 44 + insets.top }, style]}>
      <Text style={styles.compactTitle} numberOfLines={1}>
        {title}
      </Text>
    </Animated.View>
  );
  return { onScroll, bar };
}

export function PageHeader({
  title,
  sub,
  eyebrow,
  right,
}: {
  title: string;
  sub?: string;
  /** Small line above the title, e.g. today's date. */
  eyebrow?: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.pageHead}>
      <View style={{ flex: 1, minWidth: 0 }}>
        {eyebrow ? <Text style={text.label}>{eyebrow}</Text> : null}
        <Text style={text.largeTitle} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        {sub ? <Text style={text.dim}>{sub}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function SectionTitle({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={text.headline} accessibilityRole="header">
        {title}
      </Text>
      {right}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** A group of rows on one surface, separated by hairlines. */
export function ListCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.listCard, style]}>{children}</View>;
}

export function ListRow({
  children,
  onPress,
  onLongPress,
  active,
  last,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  active?: boolean;
  last?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={400}
      disabled={!onPress && !onLongPress}
      style={(s: PressState) => [
        styles.listRow,
        pressable,
        !last && styles.listRowLine,
        (s.hovered || s.pressed) && onPress ? { backgroundColor: C.cardHi } : null,
        active && { backgroundColor: C.accentDim },
        style,
      ]}>
      {children}
    </Pressable>
  );
}

// ── Controls ────────────────────────────────────────────────────────────

export function Button({
  label,
  onPress,
  icon,
  kind = 'secondary',
  style,
  small,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  kind?: 'primary' | 'secondary' | 'tinted' | 'ghost' | 'danger';
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const fg =
    kind === 'primary' ? C.onAccent : kind === 'danger' ? C.danger : kind === 'secondary' ? C.text : C.accent;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      hitSlop={small ? 6 : 0}
      style={(s: PressState) => [
        styles.button,
        pressable,
        small && styles.buttonSmall,
        kind === 'primary' && { backgroundColor: C.accent },
        kind === 'secondary' && { backgroundColor: C.cardHi },
        kind === 'tinted' && { backgroundColor: C.accentDim },
        s.hovered && { opacity: 0.9 },
        s.pressed && down,
        style,
      ]}>
      {icon ? <Ionicons name={icon} size={small ? 15 : 18} color={fg} /> : null}
      <Text style={[styles.buttonLabel, small && { fontSize: 14 }, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  color = C.textDim,
  size = 18,
  filled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  size?: number;
  /** On a round grey background. */
  filled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={(s: PressState) => [
        styles.iconButton,
        pressable,
        // Bigger icons get a bigger button so the tap area grows with them.
        size > 20 && { width: size + 20, height: size + 20, borderRadius: (size + 20) / 2 },
        filled && { backgroundColor: C.card },
        (s.hovered || s.pressed) && { backgroundColor: C.cardHi },
        s.pressed && down,
      ]}>
      <Ionicons name={icon} size={size} color={color} />
    </Pressable>
  );
}

export function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={(s: PressState) => [
        styles.chip,
        pressable,
        active && { backgroundColor: C.accent },
        s.pressed && down,
      ]}>
      <Text style={[styles.chipLabel, active && { color: C.onAccent, fontFamily: F.semi }]}>{label}</Text>
    </Pressable>
  );
}

/** iPhone-style switch between a few views; the highlight slides to the chosen one. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.key === value));
  const slot = width / options.length;
  const thumb = useAnimatedStyle(() => ({
    transform: [
      { translateX: withTiming(index * slot, { duration: 240, easing: Easing.bezier(0.23, 1, 0.32, 1) }) },
    ],
  }));
  return (
    <View style={styles.segmented} accessibilityRole="tablist">
      <View style={styles.segmentedInner} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width ? <Animated.View style={[styles.thumb, { width: slot }, thumb]} /> : null}
        {options.map((o) => (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: o.key === value }}
            style={styles.segment}>
            <Text style={[styles.segmentText, o.key === value && { color: C.text, fontFamily: F.semi }]}>
              {o.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function Empty({ icon, title, hint }: { icon: IconName; title: string; hint?: string }) {
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={34} color={C.textFaint} />
      <Text style={[text.h2, { textAlign: 'center' }]}>{title}</Text>
      {hint ? <Text style={[text.dim, { textAlign: 'center', color: C.textFaint }]}>{hint}</Text> : null}
    </View>
  );
}

export function HeaderButton({
  icon,
  label,
  onPress,
  color = C.accent,
}: {
  icon?: IconName;
  label?: string;
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={label ?? icon}
      style={({ pressed }) => ({
        opacity: pressed ? 0.6 : 1,
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 36,
        paddingHorizontal: 4,
        marginRight: Platform.OS === 'web' ? 12 : 0,
      })}>
      {icon ? <Ionicons name={icon} size={22} color={color} /> : null}
      {label && !icon ? <Text style={{ color, fontSize: 17, fontFamily: F.semi }}>{label}</Text> : null}
    </Pressable>
  );
}

/** Small "label / value" pair for stats rows. */
export function Stat({ label, value, children }: { label: string; value?: string; children?: ReactNode }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={text.faint}>{label}</Text>
      {children ?? <Text style={text.num}>{value}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  compactBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18,18,20,0.96)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.sep,
  },
  compactTitle: { color: C.text, fontFamily: F.semi, fontSize: 17 },
  pageHead: { flexDirection: 'row', alignItems: 'flex-end', gap: S.sm, marginBottom: S.xs },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: S.md,
    minHeight: 32,
  },
  // The invisible border lets a card light up (held, selected) without moving.
  card: { backgroundColor: C.card, borderRadius: R.lg, padding: S.lg, borderWidth: 1, borderColor: 'transparent' },
  listCard: {
    backgroundColor: C.card,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    minHeight: 52,
    paddingVertical: S.md,
    paddingHorizontal: S.lg,
  },
  listRowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.sep },
  button: {
    height: 48,
    borderRadius: 14,
    paddingHorizontal: S.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  buttonSmall: { height: 34, paddingHorizontal: 14, borderRadius: 17 },
  buttonLabel: { fontSize: 16, fontFamily: F.semi, letterSpacing: -0.2 },
  iconButton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  chip: {
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.cardHi,
    justifyContent: 'center',
  },
  chipLabel: { color: C.text, fontSize: 13, fontFamily: F.medium },
  segmented: { padding: 2, borderRadius: 10, backgroundColor: 'rgba(118,118,128,0.24)' },
  segmentedInner: { flexDirection: 'row' },
  thumb: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: 8, backgroundColor: '#636366' },
  segment: { flex: 1, height: 34, alignItems: 'center', justifyContent: 'center' },
  segmentText: { color: C.textDim, fontFamily: F.medium, fontSize: 13 },
  empty: { alignItems: 'center', paddingVertical: S.xxl, paddingHorizontal: S.xl, gap: S.sm },
});
