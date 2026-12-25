import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type PressableStateCallbackType } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Avatar } from '@/components/avatar';
import { BodyMap } from '@/components/body-map';
import { SigilView } from '@/components/sigil';
import { CountUp } from '@/components/count-up';
import { MuscleBars } from '@/components/muscle-bars';
import { RadarChart } from '@/components/radar-chart';
import {
  Card,
  Empty,
  IconButton,
  ListCard,
  ListRow,
  Page,
  SectionTitle,
  Segmented,
  text,
  useCompactTitle,
  type IconName,
  down,
  pressable,
} from '@/components/ui';
import { backupDue } from '@/lib/backup';
import { dayKey, dayStreak } from '@/lib/calendar';
import {
  getSetting,
  latestMeasurements,
  listExercises,
  recordRows,
  sigilRows,
  listMeasurements,
  listRestDays,
  profileTotals,
  setSetting,
  statSets,
  trainingTime,
  workoutsBetween,
} from '@/lib/db';
import { fmtMeasure, WEIGHT } from '@/lib/measures';
import { dailyTotals, getGoals, waterBetween } from '@/lib/food-db';
import { fmtDurationShort, fmtVolume, plural } from '@/lib/format';
import { groupRecords, recordBook } from '@/lib/records';
import { buildSigil, sigilInputs } from '@/lib/sigil';
import { nutritionSummary, weightChange } from '@/lib/overview';
import { GROUPS, heat, muscleStats, periodRange, type Period } from '@/lib/stats';
import { C, F, F as Font, R, S, useIsDesktop } from '@/lib/theme';
import { useFocusData } from '@/lib/use-focus-data';
import { choose } from '@/lib/dialog';
import { haptic } from '@/lib/haptics';
import { pickPhoto } from '@/lib/photo';

const PERIODS: { key: Period; label: string }[] = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

export default function ProfileTab() {
  const desktop = useIsDesktop();
  const compact = useCompactTitle('Profile');
  const [period, setPeriod] = useState<Period>('month');
  const range = periodRange(period);
  const periodName = range.label.toLowerCase().startsWith('this') ? range.label.toLowerCase() : range.label;

  const [data] = useFocusData(async (db) => {
    const days = { from: dayKey(range.from), to: dayKey(range.to) };
    const prevDays = { from: dayKey(range.prevFrom), to: dayKey(range.from - 1) };
    const [cur, prev, time, prevTime, food, prevFood, water, prevWater, goals, weights] = await Promise.all([
      statSets(db, range.from, range.to + 1),
      statSets(db, range.prevFrom, range.from),
      trainingTime(db, range.from, range.to + 1),
      trainingTime(db, range.prevFrom, range.from),
      dailyTotals(db, days.from, days.to),
      dailyTotals(db, prevDays.from, prevDays.to),
      waterBetween(db, days.from, days.to),
      waterBetween(db, prevDays.from, prevDays.to),
      getGoals(db),
      listMeasurements(db, WEIGHT.key),
    ]);
    return {
      now: muscleStats(cur),
      before: muscleStats(prev),
      time,
      prevTime,
      eat: nutritionSummary(food, water, goals),
      eatBefore: nutritionSummary(prevFood, prevWater, goals),
      weight: weightChange(weights, range.from, range.to + 1),
      weightBefore: weightChange(weights, range.prevFrom, range.from),
    };
  }, period);

  const [profile] = useFocusData(async (db) => {
    const [name, totals, exercises, latest, workouts, rest] = await Promise.all([
      getSetting(db, 'profile_name', ''),
      profileTotals(db),
      listExercises(db),
      latestMeasurements(db),
      workoutsBetween(db, 0, Date.now() + 1),
      listRestDays(db),
    ]);
    const lastBackup = Number(await getSetting(db, 'last_backup', '0')) || null;
    const photo = await getSetting(db, 'profile_photo', '');
    const book = recordBook(await recordRows(db));
    const counts = new Map<number, number>();
    for (const e of book.events) counts.set(e.workout_id, (counts.get(e.workout_id) ?? 0) + 1);
    const sigilList = sigilInputs(await sigilRows(db), counts);
    const streak = dayStreak(new Set([...workouts.map((w) => dayKey(w.started_at)), ...rest]));
    return {
      name,
      photo,
      sigil: sigilList[0] ? buildSigil(sigilList[0]) : null,
      sigilCount: sigilList.length,
      records: {
        count: book.events.length,
        latest: groupRecords(book.events).slice(0, 3),
        exercises: book.bests.length,
      },
      totals,
      exercises: exercises.length,
      weight: latest[WEIGHT.key]?.value,
      streak,
      backupDue: backupDue(lastBackup) && totals.workouts > 0,
    };
  });

  const now = data?.now;
  const before = data?.before;
  const empty = data && now?.sets === 0;

  return (
    <View style={{ flex: 1 }}>
    <Page maxWidth={1000} topInset onScroll={compact.onScroll}>
      {profile ? (
        <>
          <ProfileHead
            name={profile.name}
            photo={profile.photo}
            first={profile.totals.first}
            backupDue={profile.backupDue}
          />
          <Card style={styles.totals}>
            <Total label="Workouts" value={profile.totals.workouts} />
            <View style={styles.totalDivider} />
            <Total label="Total volume" value={profile.totals.volume} format={fmtVolume} wide />
            <View style={styles.totalDivider} />
            <Total label="Sets" value={profile.totals.sets} />
          </Card>
          <RecordsCard {...profile.records} />
          <ListCard>
            <Shortcut icon="search" tint="#0A84FF" label="Exercises" sub={String(profile.exercises)} href="/exercises" />
            <Shortcut
              icon="calendar"
              tint="#FF453A"
              label="Calendar"
              sub={profile.streak ? `${profile.streak} day streak` : 'Rest days'}
              href="/calendar"
            />
            <Shortcut
              icon="body"
              tint="#30B158"
              label="Measures"
              sub={profile.weight != null ? fmtMeasure(profile.weight, 'kg') : 'Weight & body'}
              href="/measures"
            />
            <Shortcut
              icon="sparkles"
              tint="#7D5BE6"
              label="Sigils"
              sub={profile.sigilCount ? `${profile.sigilCount} grown` : 'One per workout'}
              href="/sigils"
              art={profile.sigil ? <SigilView sigil={profile.sigil} size={30} /> : undefined}
              last
            />
          </ListCard>
          <Pressable
            onPress={() => router.push('/year')}
            accessibilityRole="button"
            accessibilityLabel={`Year in Iron ${new Date().getFullYear()}`}
            style={({ pressed }) => [styles.yearTile, pressable, pressed && down]}>
            <LinearGradient
              colors={['#0B4A5C', '#4C1D95']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <Ionicons name="play-circle" size={34} color="#fff" />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[text.h2, { color: '#fff' }]}>Year in Iron</Text>
              <Text style={[text.faint, { color: 'rgba(255,255,255,0.75)' }]} numberOfLines={1}>
                Your {new Date().getFullYear()} story
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.7)" />
          </Pressable>
        </>
      ) : null}

      <SectionTitle title="Statistics" />
      <Text style={[text.dim, { marginTop: -S.xs }]}>{`${range.label} compared with ${range.prevLabel}`}</Text>
      <Segmented options={PERIODS} value={period} onChange={setPeriod} />

      {now && before ? (
        <Animated.View key={period} entering={FadeIn.duration(200)} style={styles.summary}>
          <Summary label="Workouts" value={now.workouts} prev={before.workouts} />
          <Summary label="Time" value={data.time} prev={data.prevTime} format={(n) => fmtDurationShort(n)} />
          <Summary label="Volume" value={now.volume} prev={before.volume} format={(n) => fmtVolume(n)} />
          <Summary label="Sets" value={now.sets} prev={before.sets} />
        </Animated.View>
      ) : null}

      {empty ? (
        <Empty
          icon="stats-chart-outline"
          title={`No workouts in ${periodName} yet`}
          hint="Finish a workout and your muscle distribution shows up here."
        />
      ) : now && before ? (
        <View style={[{ gap: S.md }, desktop && styles.columns]}>
          <View style={desktop ? styles.column : undefined}>
            <SectionTitle title="Muscle distribution" />
            <Card style={styles.chartCard}>
              <RadarChart axes={GROUPS} values={now.groups} compare={before.groups} size={desktop ? 340 : 300} />
              <View style={styles.legend}>
                <View style={styles.legendItem}>
                  <View style={[styles.swatch, { backgroundColor: C.accent }]} />
                  <Text style={text.faint}>{range.label}</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.swatch, styles.swatchDashed]} />
                  <Text style={text.faint}>{range.prevLabel}</Text>
                </View>
              </View>
            </Card>
          </View>
          <View style={desktop ? styles.column : undefined}>
            <SectionTitle title="Body heatmap" />
            <Card style={[styles.chartCard, { gap: S.lg }]}>
              <BodyMap heat={heat(now.regions)} height={desktop ? 300 : 260} />
              <MuscleBars regions={now.regions} count={8} />
            </Card>
          </View>
        </View>
      ) : null}

      {data ? (
        <Animated.View key={`eat-${period}`} entering={FadeIn.duration(200)} style={{ gap: S.sm }}>
          <SectionTitle
            title="Eating and body"
            right={
              <Text style={text.faint}>
                {data.eat.days
                  ? `${data.eat.days} ${data.eat.days === 1 ? 'day' : 'days'} logged`
                  : 'Nothing logged yet'}
              </Text>
            }
          />
          <View style={styles.summary}>
            <Summary
              label="Calories per day"
              noPrev={data.eatBefore.days ? undefined : `Nothing logged in ${range.prevLabel}`}
              value={data.eat.kcal}
              prev={data.eatBefore.kcal}
              format={(n) => `${Math.round(n).toLocaleString('en-US')} kcal`}
              neutral
            />
            <Summary
              label="Protein per day"
              noPrev={data.eatBefore.days ? undefined : `Nothing logged in ${range.prevLabel}`}
              value={data.eat.protein}
              prev={data.eatBefore.protein}
              format={(n) => `${Math.round(n)} g`}
            />
            <Summary
              label="Days on calorie goal"
              noPrev={data.eatBefore.days ? undefined : `Nothing logged in ${range.prevLabel}`}
              value={data.eat.onTarget}
              prev={data.eatBefore.onTarget}
              suffix={data.eat.days ? ` / ${data.eat.days}` : undefined}
            />
            <Summary
              label="Days on protein goal"
              noPrev={data.eatBefore.days ? undefined : `Nothing logged in ${range.prevLabel}`}
              value={data.eat.proteinDays}
              prev={data.eatBefore.proteinDays}
              suffix={data.eat.days ? ` / ${data.eat.days}` : undefined}
            />
            <Summary
              label="Water per day"
              noPrev={data.eatBefore.waterMl ? undefined : `No water logged in ${range.prevLabel}`}
              value={data.eat.waterMl}
              prev={data.eatBefore.waterMl}
              format={(n) => `${(n / 1000).toFixed(1)} L`}
            />
            <View style={styles.summaryCard}>
              <Text style={text.faint}>Weight</Text>
              <Text style={styles.summaryValue}>
                {data.weight
                  ? fmtMeasure(data.weight.now, 'kg')
                  : profile?.weight != null
                    ? fmtMeasure(profile.weight, 'kg')
                    : '–'}
              </Text>
              <Text style={[styles.delta, { color: C.textDim }]} numberOfLines={1}>
                {data.weight
                  ? data.weight.change === 0
                    ? `No change in ${periodName}`
                    : `${data.weight.change > 0 ? '▲' : '▼'} ${Math.abs(data.weight.change).toFixed(1)} kg in ${periodName}`
                  : 'Weigh in twice for a trend'}
              </Text>
            </View>
          </View>
        </Animated.View>
      ) : null}
    </Page>
    {compact.bar}
    </View>
  );
}

type PressState = PressableStateCallbackType & { hovered?: boolean };

function ProfileHead({
  name: saved,
  photo: savedPhoto,
  first,
  backupDue: due,
}: {
  name: string;
  photo: string;
  first: number | null;
  backupDue: boolean;
}) {
  const db = useSQLiteContext();
  const [name, setName] = useState(saved);
  const [focused, setFocused] = useState(false);
  const [textWidth, setTextWidth] = useState(0);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  useEffect(() => setName(saved), [saved]);
  const save = () => setSetting(db, 'profile_name', name.trim());

  // Profile picture: take one or pick one you already have; it stays on this phone.
  const [photo, setPhoto] = useState(savedPhoto);
  useEffect(() => setPhoto(savedPhoto), [savedPhoto]);
  const changePhoto = async () => {
    if (photo) {
      const pick = await choose({
        title: 'Profile picture',
        cancelLabel: 'Cancel',
        icon: 'person-circle-outline',
        choices: [
          { label: 'New photo', value: 'new', icon: 'camera-outline', primary: true },
          { label: 'Remove photo', value: 'remove', icon: 'trash-outline' },
        ],
      });
      if (pick === 'remove') {
        setPhoto('');
        await setSetting(db, 'profile_photo', '');
        return;
      }
      if (pick !== 'new') return;
    }
    const img = await pickPhoto({ title: 'Profile picture', square: true, width: 360 });
    if (!img) return;
    haptic.success();
    setPhoto(img);
    await setSetting(db, 'profile_photo', img);
  };
  const since = first
    ? `Training since ${new Date(first).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`
    : 'Your first workout starts the story';

  return (
    <View style={styles.head}>
      <Pressable
        onPress={changePhoto}
        accessibilityRole="button"
        accessibilityLabel={photo ? 'Change profile picture' : 'Add a profile picture'}
        style={({ pressed }) => pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] }}>
        <Avatar photo={photo} name={name} size={72} />
        <View style={styles.cameraBadge}>
          <Ionicons name="camera" size={12} color={C.onAccent} />
        </View>
      </Pressable>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={[styles.nameWrap, focused && styles.nameWrapFocused]}>
          {/* Invisible copy of the name to size the field, so the pencil sits right after it. */}
          <Text
            style={[styles.name, styles.measure]}
            pointerEvents="none"
            onLayout={(e) => setTextWidth(e.nativeEvent.layout.width)}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants">
            {name || 'Your name'}
          </Text>
          <TextInput
            ref={input}
            value={name}
            onChangeText={setName}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              save();
            }}
            onSubmitEditing={save}
            placeholder="Your name"
            placeholderTextColor={C.textFaint}
            returnKeyType="done"
            maxLength={40}
            accessibilityLabel="Your name"
            style={[styles.name, textWidth ? { width: textWidth + 6 } : null]}
          />
          {!focused ? (
            <Pressable onPress={() => input.current?.focus()} hitSlop={12} accessibilityLabel="Edit your name">
              <Ionicons name="pencil" size={14} color={C.textDim} />
            </Pressable>
          ) : null}
        </View>
        <Text style={text.dim}>{since}</Text>
      </View>
      <View>
        <IconButton
          icon="settings-outline"
          label={due ? 'Settings (a backup is due)' : 'Settings'}
          size={23}
          color={C.accent}
          filled
          onPress={() => router.push('/settings')}
        />
        {due ? <View style={styles.cogDot} pointerEvents="none" /> : null}
      </View>
    </View>
  );
}

function Total({
  label,
  value,
  wide,
  format = (n) => Math.round(n).toLocaleString('en-US'),
}: {
  label: string;
  value: number;
  /** More room, for the long volume figure. */
  wide?: boolean;
  format?: (n: number) => string;
}) {
  return (
    <View style={[styles.total, wide && { flex: 1.5 }]}>
      <CountUp value={value} format={format} style={styles.totalValue} />
      <Text style={text.faint} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Personal records: how many, and the latest ones. Opens the records page. */
function RecordsCard({
  count,
  latest,
  exercises,
}: {
  count: number;
  latest: ReturnType<typeof groupRecords>;
  exercises: number;
}) {
  return (
    <Pressable
      onPress={() => router.push('/records')}
      accessibilityRole="button"
      accessibilityLabel={`Personal records, ${count}`}
      style={(s: PressState) => [
        styles.records,
        pressable,
        s.hovered && { backgroundColor: C.cardHi },
        s.pressed && down,
      ]}>
      <View style={styles.recordsHead}>
        <View style={styles.recordsIcon}>
          <Ionicons name="trophy" size={17} color={C.gold} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={text.strong}>Personal records</Text>
          <Text style={text.faint} numberOfLines={1}>
            {count
              ? `${plural(count, 'record')} broken · ${plural(exercises, 'exercise')}`
              : exercises
                ? `Bests for ${plural(exercises, 'exercise')} · beat one for a record`
                : 'Your best lifts show up after your first workout'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={C.textFaint} />
      </View>
      {latest.map((e) => (
        <View key={e.key} style={styles.recordLine}>
          <Text style={[text.body, { flex: 1, minWidth: 0, fontFamily: F.semi }]} numberOfLines={1}>
            {e.name}
          </Text>
          <Text style={[text.body, { color: C.gold }]} numberOfLines={1}>
            {e.kinds.join(' + ')}
          </Text>
        </View>
      ))}
    </Pressable>
  );
}

function Shortcut({
  icon,
  tint,
  label,
  sub,
  href,
  art,
  last,
}: {
  icon: IconName;
  /** Color of the icon's little square. */
  tint: string;
  label: string;
  sub: string;
  href: Href;
  /** Drawn instead of the icon, e.g. your newest sigil. */
  art?: ReactNode;
  last?: boolean;
}) {
  return (
    <ListRow onPress={() => router.push(href)} last={last}>
      {art ?? (
        <View style={[styles.shortcutIcon, { backgroundColor: tint }]}>
          <Ionicons name={icon} size={17} color="#fff" />
        </View>
      )}
      <Text style={[text.body, { flex: 1, fontFamily: Font.medium }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={text.faint} numberOfLines={1}>
        {sub}
      </Text>
      <Ionicons name="chevron-forward" size={16} color={C.textFaint} />
    </ListRow>
  );
}

function Summary({
  label,
  value,
  prev,
  format = (n) => String(Math.round(n)),
  suffix,
  neutral,
  noPrev,
}: {
  label: string;
  value: number;
  prev: number;
  format?: (n: number) => string;
  /** Text after the number, e.g. " / 12". */
  suffix?: string;
  /** More isn't better (calories): don't color an increase green. */
  neutral?: boolean;
  /** Shown instead of the comparison when the previous period has no data. */
  noPrev?: string;
}) {
  const diff = format(value) === format(prev) ? 0 : value - prev;
  const up = diff > 0;
  return (
    <View style={styles.summaryCard}>
      <Text style={text.faint}>{label}</Text>
      <CountUp value={value} format={suffix ? (n) => format(n) + suffix : format} style={styles.summaryValue} />
      <Text
        style={[styles.delta, { color: diff === 0 || noPrev ? C.textFaint : up && !neutral ? C.good : C.textDim }]}
        numberOfLines={2}>
        {noPrev ?? (diff === 0 ? 'Same as before' : `${up ? '▲' : '▼'} ${format(Math.abs(diff))}`)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cogDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: C.gold,
    borderWidth: 2,
    borderColor: C.bg,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.lg,
    marginTop: S.xs,
    marginBottom: S.sm,
  },
  yearTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    padding: S.lg,
    minHeight: 76,
    borderRadius: R.lg,
    overflow: 'hidden',
  },
  records: {
    gap: S.sm,
    padding: S.md,
    paddingHorizontal: S.lg,
    borderRadius: R.lg,
    backgroundColor: C.card,
  },
  recordsHead: { flexDirection: 'row', alignItems: 'center', gap: S.md },
  recordsIcon: {
    width: 32,
    height: 32,
    borderRadius: R.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.cardHi,
  },
  recordLine: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingLeft: 44 },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.accent,
    borderWidth: 2,
    borderColor: C.bg,
  },
  nameWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'transparent',
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  // Invisible copy of the name used to size the field: it must never catch taps meant for the field.
  measure: { position: 'absolute', opacity: 0, left: 0, top: 0, zIndex: -1, pointerEvents: 'none' },
  nameWrapFocused: { borderBottomColor: C.accentLine },
  name: {
    color: C.text,
    fontFamily: F.display,
    fontSize: 24,
    letterSpacing: -0.6,
    paddingVertical: 2,
    minWidth: 60,
    flexShrink: 1,
    outlineStyle: 'none',
  } as never,
  totals: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: S.sm, paddingVertical: S.md },
  totalDivider: { width: StyleSheet.hairlineWidth, height: 32, backgroundColor: C.sep },
  total: { flex: 1, gap: 2, alignItems: 'center' },
  totalValue: {
    color: C.text,
    fontFamily: F.display,
    fontSize: 20,
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
  shortcutIcon: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  summaryCard: {
    flexGrow: 1,
    flexBasis: '22%',
    minWidth: 140,
    gap: 3,
    padding: S.md,
    borderRadius: R.lg,
    backgroundColor: C.card,
  },
  summaryValue: {
    color: C.text,
    fontFamily: F.display,
    fontSize: 20,
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
  delta: { fontFamily: F.medium, fontSize: 12 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: S.lg },
  column: { flex: 1, minWidth: 0 },
  chartCard: { paddingVertical: S.lg, alignItems: 'stretch' },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: S.lg,
    marginTop: S.sm,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 3, borderRadius: 2 },
  swatchDashed: {
    backgroundColor: 'transparent',
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderColor: C.textFaint,
    height: 0,
  },
});
