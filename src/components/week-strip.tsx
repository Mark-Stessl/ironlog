import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { dayKey } from '@/lib/calendar';
import { C, F } from '@/lib/theme';

const DAY = 24 * 60 * 60 * 1000;
const LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function startOfWeek(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
  return d.getTime();
}

/** Weeks in a row (up to now) with at least one workout. This week counts once it has one. */
export function weekStreak(finishedAt: number[], now = Date.now()): number {
  const weeks = new Set(finishedAt.map(startOfWeek));
  let week = startOfWeek(now);
  if (!weeks.has(week)) week = startOfWeek(week - DAY); // this week isn't over yet
  let streak = 0;
  while (weeks.has(week)) {
    streak++;
    week = startOfWeek(week - DAY);
  }
  return streak;
}

/** Monday–Sunday of the current week across the full width; days you trained light up. */
export function WeekStrip({
  finishedAt,
  restDays = [],
  now = Date.now(),
}: {
  finishedAt: number[];
  restDays?: string[];
  now?: number;
}) {
  const rest = new Set(restDays);
  const monday = startOfWeek(now);
  const today = new Date(now).setHours(0, 0, 0, 0);
  const trained = new Set(finishedAt.map((t) => new Date(t).setHours(0, 0, 0, 0)));

  return (
    <View style={styles.days}>
      {LABELS.map((label, i) => {
        const day = new Date(monday + i * DAY + 12 * 60 * 60 * 1000).setHours(0, 0, 0, 0); // DST-safe
        const done = trained.has(day);
        const isToday = day === today;
        const isRest = !done && rest.has(dayKey(day));
        return (
          <View
            key={i}
            style={styles.day}
            accessibilityLabel={`${new Date(day).toLocaleDateString('en-US', { weekday: 'long' })}${done ? ', trained' : isRest ? ', rest day' : ''}`}>
            <Text style={[styles.label, isToday && { color: C.accent }]}>{label}</Text>
            <View style={[styles.dot, isToday && styles.dotToday, day > today && styles.future]}>
              {done ? (
                <Animated.View entering={ZoomIn.delay(i * 40).duration(220)} style={styles.dotDone}>
                  <Ionicons name="checkmark" size={18} color={C.onAccent} />
                </Animated.View>
              ) : isRest ? (
                <Ionicons name="moon" size={13} color={C.textDim} />
              ) : (
                <Text style={[styles.date, isToday && { color: C.text }]}>{new Date(day).getDate()}</Text>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 6 },
  label: { color: C.textFaint, fontFamily: F.semi, fontSize: 12 },
  dot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.cardHi,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotToday: { borderWidth: 2, borderColor: C.accent },
  future: { backgroundColor: 'transparent' },
  date: { color: C.textFaint, fontFamily: F.medium, fontSize: 13, fontVariant: ['tabular-nums'] },
  dotDone: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
