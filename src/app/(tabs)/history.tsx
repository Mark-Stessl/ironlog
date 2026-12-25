import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProgressChart } from '@/components/progress-chart';
import { SigilView } from '@/components/sigil';
import { Card, Empty, IconButton, ListCard, ListRow, PageHeader, text, useCompactTitle } from '@/components/ui';
import { listFinishedWorkouts, recordRows, sigilRows, type WorkoutSummary } from '@/lib/db';
import { fmtDurationShort, fmtVolume, plural } from '@/lib/format';
import { recordBook } from '@/lib/records';
import { buildSigil, sigilInputs } from '@/lib/sigil';
import { weeklyTotals } from '@/lib/stats';
import { C, R, S, useIsDesktop } from '@/lib/theme';
import { useFocusData } from '@/lib/use-focus-data';

/** Training progress and every finished workout, grouped by month. */
export default function HistoryTab() {
  const desktop = useIsDesktop();
  const insets = useSafeAreaInsets();
  const { onScroll, bar } = useCompactTitle('History');
  const [data] = useFocusData(async (db) => {
    const workouts = await listFinishedWorkouts(db);
    const book = recordBook(await recordRows(db));
    const records = new Map<number, number>();
    for (const e of book.events) records.set(e.workout_id, (records.get(e.workout_id) ?? 0) + 1);
    const sigils = new Map(sigilInputs(await sigilRows(db), records).map((w) => [w.id, buildSigil(w)]));
    return { workouts, sigils, records, total: book.events.length };
  });
  const workouts = data?.workouts ?? [];

  const sections: { title: string; data: WorkoutSummary[] }[] = [];
  for (const w of workouts) {
    const title = new Date(w.started_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const last = sections[sections.length - 1];
    if (last?.title === title) last.data.push(w);
    else sections.push({ title, data: [w] });
  }

  const header = (
    <View style={{ gap: S.md }}>
      <PageHeader
        title="History"
        sub={data ? plural(workouts.length, 'workout') : ' '}
        right={
          <IconButton icon="calendar-outline" label="Calendar" size={22} color={C.accent} filled onPress={() => router.push('/calendar')} />
        }
      />
      {workouts.length ? (
        <>
          <Card>
            <ProgressChart weeks={weeklyTotals(workouts, 12)} />
          </Card>
          <ListCard>
            <ListRow onPress={() => router.push('/records')} last>
              <Ionicons name="trophy" size={20} color={C.gold} />
              <Text style={[text.h2, { flex: 1 }]}>Personal records</Text>
              <Text style={text.faint}>{data?.total}</Text>
              <Ionicons name="chevron-forward" size={18} color={C.textFaint} />
            </ListRow>
          </ListCard>
        </>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <SectionList
        sections={sections}
        keyExtractor={(w) => String(w.id)}
        onScroll={onScroll}
        scrollEventThrottle={32}
        stickySectionHeadersEnabled={false}
        initialNumToRender={10}
        windowSize={9}
        contentContainerStyle={[styles.content, { paddingTop: (desktop ? 32 : S.lg) + insets.top }]}
        ListHeaderComponent={header}
        ListEmptyComponent={
          data ? <Empty icon="time-outline" title="No workouts yet" hint="Finished workouts show up here." /> : undefined
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.month}>
            <Text style={text.headline}>{section.title}</Text>
            <Text style={text.faint}>{plural(section.data.length, 'workout')}</Text>
          </View>
        )}
        renderItem={({ item: w, index, section }) => {
          const end = w.finished_at ?? w.started_at;
          const last = index === section.data.length - 1;
          const sigil = data?.sigils.get(w.id);
          const records = data?.records.get(w.id) ?? 0;
          return (
            <View style={[styles.item, index === 0 && styles.first, last && styles.last]}>
              <ListRow
                last={last}
                onPress={() => router.push({ pathname: '/workout/[id]', params: { id: String(w.id) } })}>
                {sigil ? <SigilView sigil={sigil} size={46} /> : null}
                <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                  <View style={styles.line}>
                    <Text style={[text.h2, { flex: 1 }]} numberOfLines={1}>
                      {w.name}
                    </Text>
                    <Text style={text.faint}>
                      {new Date(end).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })}
                    </Text>
                  </View>
                  <Text style={text.faint} numberOfLines={1}>
                    {w.exercise_names}
                  </Text>
                  <View style={styles.line}>
                    <Text style={[text.dim, styles.num]}>
                      {fmtVolume(w.volume)} · {plural(w.set_count, 'set')} · {fmtDurationShort(end - w.started_at)}
                    </Text>
                    {records ? (
                      <View style={styles.records}>
                        <Ionicons name="trophy" size={12} color={C.gold} />
                        <Text style={[text.faint, { color: C.gold }]}>{records}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </ListRow>
            </View>
          );
        }}
      />
      {bar}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: S.lg, paddingBottom: 48 },
  month: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: S.xl, marginBottom: S.md },
  item: { backgroundColor: C.card, overflow: 'hidden' },
  first: { borderTopLeftRadius: R.lg, borderTopRightRadius: R.lg },
  last: { borderBottomLeftRadius: R.lg, borderBottomRightRadius: R.lg },
  line: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  num: { flex: 1, color: C.text, fontVariant: ['tabular-nums'] },
  records: { flexDirection: 'row', alignItems: 'center', gap: 3 },
});
