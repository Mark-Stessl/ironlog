import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { Avatar } from '@/components/avatar';
import { Elapsed } from '@/components/elapsed';
import { RecoveryCard } from '@/components/recovery-card';
import { SoundToggle } from '@/components/sound-toggle';
import {
  Button,
  Card,
  down,
  Empty,
  ListCard,
  ListRow,
  Page,
  PageHeader,
  pressable,
  SectionTitle,
  text,
  useCompactTitle,
} from '@/components/ui';
import { startOfWeek, WeekStrip, weekStreak } from '@/components/week-strip';
import { dayKey } from '@/lib/calendar';
import {
  createRoutine,
  getActiveWorkout,
  getSetting,
  listFinishedWorkouts,
  listRestDays,
  listRoutines,
  recentMuscleSets,
  recordRows,
  routinesWithExercises,
  startWorkout,
  type RoutineSummary,
} from '@/lib/db';
import { confirm } from '@/lib/dialog';
import { dailyTotals, dayWater, getGoals } from '@/lib/food-db';
import { plural } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { latestRecords, recordBook, type RecordEvent } from '@/lib/records';
import { groupsOf, recovery, suggestRoutine } from '@/lib/recovery';
import { C, F, R, S, useIsDesktop } from '@/lib/theme';
import { useFocusData } from '@/lib/use-focus-data';

/** The start page: your week, the workout to start next, routines, food and recovery. */
export default function TodayTab() {
  const db = useSQLiteContext();
  const desktop = useIsDesktop();
  const { onScroll, bar } = useCompactTitle('Today');
  const [data] = useFocusData(async (d) => {
    const today = dayKey(Date.now());
    const [name, photo, active, routines, finished, rest, food, water, goals, sets, detailed] = await Promise.all([
      getSetting(d, 'profile_name', ''),
      getSetting(d, 'profile_photo', ''),
      getActiveWorkout(d),
      listRoutines(d),
      listFinishedWorkouts(d),
      listRestDays(d),
      dailyTotals(d, today, today),
      dayWater(d, today),
      getGoals(d),
      recentMuscleSets(d),
      routinesWithExercises(d),
    ]);
    const fresh = latestRecords(recordBook(await recordRows(d)).events);
    // The routine whose muscles have rested the most.
    const pick = suggestRoutine(
      detailed.map((r) => ({ ...r, groups: groupsOf(r.exercises) })),
      recovery(sets, Date.now()),
    );
    const kcal = food.get(today)?.kcal ?? 0;
    return { name: name.trim(), photo, active, routines, finished, rest, kcal, water, goals, fresh, pick };
  });

  const open = (id: number) => router.push({ pathname: '/workout/[id]', params: { id: String(id) } });
  const edit = (id: number) => router.push({ pathname: '/routine/[id]', params: { id: String(id) } });

  const start = async (routineId?: number) => {
    const active = data?.active;
    if (active) {
      const resume = await confirm({
        title: 'Workout in progress',
        message: `Finish or discard "${active.name}" before starting a new one. Resume it now?`,
        confirmLabel: 'Resume',
      });
      if (resume) open(active.id);
      return;
    }
    haptic.success();
    open(await startWorkout(db, routineId));
  };

  const newRoutine = async () => edit(await createRoutine(db, 'New routine'));

  const header = (
    <PageHeader
      eyebrow={new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
      title="Today"
      right={
        <View style={styles.headerRight}>
          <SoundToggle size={20} />
          <Pressable
            onPress={() => router.navigate('/profile')}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Your profile"
            style={({ pressed }) => [pressable, pressed && down]}>
            <Avatar photo={data?.photo ?? ''} name={data?.name ?? ''} size={40} />
          </Pressable>
        </View>
      }
    />
  );

  if (!data) {
    return (
      <Page topInset maxWidth={1000}>
        {header}
      </Page>
    );
  }

  const finishedAt = data.finished.map((w) => w.finished_at ?? w.started_at);
  const thisWeek = data.finished.filter((w) => (w.finished_at ?? 0) >= startOfWeek(Date.now())).length;
  const streak = weekStreak(finishedAt);
  const runnable = data.routines.filter((r) => r.exercise_count > 0);
  const hero = data.active ? undefined : (runnable.find((r) => r.id === data.pick?.id) ?? runnable[0]);
  const others = data.routines.filter((r) => r.id !== hero?.id);

  const week = (
    <Card style={{ gap: S.md }}>
      <View style={styles.weekHead}>
        <Text style={text.h2}>{thisWeek ? `${plural(thisWeek, 'workout')} this week` : 'This week'}</Text>
        {streak > 0 ? (
          <View style={styles.streak}>
            <Ionicons name="flame" size={15} color={C.gold} />
            <Text style={styles.streakText}>{plural(streak, 'week')}</Text>
          </View>
        ) : null}
      </View>
      <WeekStrip finishedAt={finishedAt} restDays={data.rest} />
    </Card>
  );

  const training = (
    <View style={styles.column}>
      {data.active ? (
        <Card style={{ gap: S.md }}>
          <View style={styles.liveHead}>
            <View style={styles.liveDot} />
            <Text style={[text.label, { color: C.good }]}>In progress</Text>
            <View style={{ flex: 1 }} />
            <Elapsed since={data.active.started_at} style={text.num} />
          </View>
          <Text style={text.title} numberOfLines={1}>
            {data.active.name}
          </Text>
          <Button label="Resume workout" icon="play" kind="primary" onPress={() => open(data.active!.id)} />
        </Card>
      ) : null}

      {week}

      {data.fresh && data.fresh.date >= Date.now() - 7 * 86_400_000 ? <NewRecords {...data.fresh} /> : null}

      {hero ? <Hero routine={hero} groups={data.pick?.id === hero.id ? data.pick.groups : null} onStart={start} onEdit={edit} /> : null}

      <SectionTitle title="Routines" right={<Button label="New" icon="add" kind="tinted" small onPress={newRoutine} />} />
      <ListCard>
        {data.routines.length === 0 ? (
          <Empty icon="list-outline" title="No routines yet" hint={'Create one like "Push day", or save a finished workout.'} />
        ) : null}
        {others.map((r) => (
          <ListRow key={r.id} onPress={() => edit(r.id)}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={text.h2} numberOfLines={1}>
                {r.name}
              </Text>
              <Text style={text.faint} numberOfLines={1}>
                {r.exercise_names ?? 'No exercises yet'}
              </Text>
            </View>
            {r.exercise_count > 0 ? (
              <Button label="Start" kind="tinted" small onPress={() => start(r.id)} />
            ) : (
              <Ionicons name="chevron-forward" size={18} color={C.textFaint} />
            )}
          </ListRow>
        ))}
        {data.active ? null : (
          <ListRow onPress={() => start()} last>
            <Ionicons name="add-circle" size={24} color={C.accent} />
            <Text style={[text.h2, { color: C.accent, flex: 1 }]}>Start empty workout</Text>
          </ListRow>
        )}
      </ListCard>
    </View>
  );

  const body = (
    <View style={styles.column}>
      <SectionTitle title="Fuel" />
      <View style={{ flexDirection: 'row', gap: S.md }}>
        <Goal
          title="Calories"
          value={Math.round(data.kcal).toLocaleString('en-US')}
          goal={`of ${data.goals.kcal.toLocaleString('en-US')} kcal`}
          progress={data.kcal / data.goals.kcal}
          color={C.accent}
        />
        <Goal
          title="Water"
          value={`${(data.water / 1000).toFixed(1)} L`}
          goal={`of ${(data.goals.waterMl / 1000).toFixed(1)} L`}
          progress={data.water / data.goals.waterMl}
          color={C.water}
        />
      </View>
      {data.finished.length ? <RecoveryCard /> : null}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <Page topInset maxWidth={1000} onScroll={onScroll}>
        {header}
        <Animated.View entering={FadeIn.duration(220)} style={desktop ? styles.columns : styles.column}>
          {desktop ? (
            <>
              <View style={{ flex: 1, minWidth: 0 }}>{training}</View>
              <View style={{ flex: 1, minWidth: 0 }}>{body}</View>
            </>
          ) : (
            <>
              {training}
              {body}
            </>
          )}
        </Animated.View>
      </Page>
      {bar}
    </View>
  );
}

/** The one workout to start now, with a big button under your thumb. */
function Hero({
  routine,
  groups,
  onStart,
  onEdit,
}: {
  routine: RoutineSummary;
  /** Set when the routine was picked because these muscles are rested. */
  groups: string[] | null;
  onStart: (id: number) => void;
  onEdit: (id: number) => void;
}) {
  return (
    <Card style={{ gap: S.lg }}>
      <Pressable
        onPress={() => onEdit(routine.id)}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${routine.name}`}
        style={({ pressed }) => [pressable, pressed && { opacity: 0.7 }, { gap: 4 }]}>
        <Text style={[text.label, { color: C.accent }]}>
          {groups?.length ? `Up next · ${groups.slice(0, 2).join(' and ')} rested` : 'Up next'}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
          <Text style={[text.largeTitle, { fontSize: 28, lineHeight: 34, flexShrink: 1 }]} numberOfLines={1}>
            {routine.name}
          </Text>
          <Ionicons name="chevron-forward" size={20} color={C.textFaint} />
        </View>
        <Text style={text.dim} numberOfLines={2}>
          {routine.exercise_names}
        </Text>
      </Pressable>
      <Button label="Start workout" icon="play" kind="primary" onPress={() => onStart(routine.id)} style={{ height: 54 }} />
    </Card>
  );
}

/** Records broken in your latest workout (shown for a week). */
function NewRecords({ workout, items }: { workout: string; items: RecordEvent[] }) {
  const names = [...new Set(items.map((e) => e.name))];
  return (
    <ListCard>
      <ListRow onPress={() => router.push('/records')} last>
        <View style={styles.trophy}>
          <Ionicons name="trophy" size={18} color={C.gold} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={text.strong} numberOfLines={1}>
            {items.length === 1 ? 'New record' : `${items.length} new records`} in {workout}
          </Text>
          <Text style={text.faint} numberOfLines={1}>
            {items.length === 1 ? `${items[0].name} · ${items[0].title}` : names.join(', ')}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={C.textFaint} />
      </ListRow>
    </ListCard>
  );
}

const RING = 44;
const STROKE = 6;
const AROUND = 2 * Math.PI * ((RING - STROKE) / 2);

/** Today's calories or water as a small ring; opens the Food tab. */
function Goal({
  title,
  value,
  goal,
  progress,
  color,
}: {
  title: string;
  value: string;
  goal: string;
  progress: number;
  color: string;
}) {
  const r = (RING - STROKE) / 2;
  return (
    <Pressable
      onPress={() => router.navigate('/food')}
      accessibilityRole="link"
      accessibilityLabel={`${title}: ${value} ${goal}`}
      style={({ pressed }) => [styles.goal, pressable, pressed && down]}>
      <View style={styles.goalHead}>
        <Text style={text.strong}>{title}</Text>
        <Svg width={RING} height={RING}>
          <Circle cx={RING / 2} cy={RING / 2} r={r} stroke={C.cardHi} strokeWidth={STROKE} fill="none" />
          {progress > 0 ? (
            <Circle
              cx={RING / 2}
              cy={RING / 2}
              r={r}
              stroke={color}
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={`${Math.min(1, progress) * AROUND} ${AROUND}`}
              fill="none"
              transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
            />
          ) : null}
        </Svg>
      </View>
      <View>
        <Text style={styles.goalValue} numberOfLines={1}>
          {value}
        </Text>
        <Text style={text.faint} numberOfLines={1}>
          {goal}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingBottom: 2 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: S.xl },
  column: { gap: S.md },
  weekHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  streakText: { color: C.gold, fontFamily: F.semi, fontSize: 14 },
  liveHead: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.good },
  trophy: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(233,190,88,0.16)',
  },
  goal: { flex: 1, gap: S.sm, padding: S.lg, borderRadius: R.lg, backgroundColor: C.card },
  goalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  goalValue: { color: C.text, fontFamily: F.display, fontSize: 24, letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
});
