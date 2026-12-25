import { router, useLocalSearchParams } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState, type ReactNode } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
  type TextInputInstance,
} from 'react-native';

import Animated from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';

import { ExerciseImage } from '@/components/exercise-image';
import { ExerciseSearch } from '@/components/exercise-search';
import { DragSortProvider, useDragItem } from '@/components/drag-sort';
import { Button, Empty, HeaderButton, IconButton, ListCard, text } from '@/components/ui';
import {
  addExerciseToRoutine,
  deleteRoutine,
  getActiveWorkout,
  getRoutine,
  listExercises,
  setExerciseOrder,
  removeRoutineExercise,
  renameRoutine,
  setRoutineExerciseSets,
  startWorkout,
  type Routine,
  type RoutineExercise,
} from '@/lib/db';
import { confirm, notify } from '@/lib/dialog';
import { plural } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { C, F, R, S, useIsDesktop } from '@/lib/theme';
import { primeKeyboard } from '@/lib/keyboard';
import { useFocusData } from '@/lib/use-focus-data';

export default function RoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const routineId = Number(id);
  const [data, reload] = useFocusData((db) => getRoutine(db, routineId), routineId);

  if (data === undefined) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  if (data === null) return <Empty icon="alert-circle-outline" title="Routine not found" />;
  return <RoutineEditor routine={data.routine} exercises={data.exercises} reload={reload} />;
}

function RoutineEditor({
  routine,
  exercises,
  reload,
}: {
  routine: Routine;
  exercises: RoutineExercise[];
  reload: () => Promise<void>;
}) {
  const db = useSQLiteContext();
  const desktop = useIsDesktop();
  const [library] = useFocusData(listExercises);
  const [name, setName] = useState(routine.name);
  const nameRef = useRef<TextInputInstance>(null);
  const [nameFocused, setNameFocused] = useState(false);
  // Freshly created routines still have the default name: put the cursor in the name field.
  const [isNew] = useState(routine.name === 'New routine');
  // Hold an exercise and drag it to rearrange.
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [rowH, setRowH] = useState(57);

  const remove = async () => {
    const ok = await confirm({
      title: `Delete "${name}"?`,
      message: 'Workouts you already logged with it are kept.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    await deleteRoutine(db, routine.id);
    router.back();
  };

  const save = async () => {
    if (exercises.length === 0) {
      notify('Add an exercise first', 'A routine needs at least one exercise.', 'list-outline');
      return;
    }
    await renameRoutine(db, routine.id, name);
    haptic.success();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const start = async () => {
    await renameRoutine(db, routine.id, name);
    const active = await getActiveWorkout(db);
    if (active) {
      notify('Workout in progress', `Finish or discard "${active.name}" first.`);
      return;
    }
    const workoutId = await startWorkout(db, routine.id);
    router.replace({ pathname: '/workout/[id]', params: { id: String(workoutId) } });
  };

  const content = (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={[styles.page, desktop && styles.pageDesktop]}
      keyboardShouldPersistTaps="handled">
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderButton icon="trash-outline" label="Delete routine" onPress={remove} color={C.danger} />
          ),
        }}
      />
      <Text style={text.label}>Routine name</Text>
      <Pressable
        onPress={() => nameRef.current?.focus()}
        style={[styles.nameField, nameFocused && { borderColor: C.accentLine }]}>
        <TextInput
          ref={nameRef}
          value={name}
          onChangeText={setName}
          onFocus={() => setNameFocused(true)}
          onEndEditing={() => renameRoutine(db, routine.id, name)}
          onBlur={() => {
            setNameFocused(false);
            renameRoutine(db, routine.id, name);
          }}
          autoFocus={isNew}
          selectTextOnFocus={isNew}
          placeholder="e.g. Push day, Leg day, Upper A"
          placeholderTextColor={C.textFaint}
          returnKeyType="done"
          style={styles.nameInput}
        />
        <Ionicons name="pencil" size={16} color={nameFocused ? C.accent : C.textDim} />
      </Pressable>
      <Text style={[text.faint, { marginTop: 2 }]}>
        {plural(exercises.length, 'exercise')} ·{' '}
        {plural(
          exercises.reduce((n, e) => n + e.target_sets, 0),
          'set',
        )}
      </Text>

      {exercises.length === 0 ? (
        <Empty
          icon="list-outline"
          title="No exercises yet"
          hint={
            desktop
              ? 'Pick exercises from the library on the right.'
              : 'Add the machines and exercises for this routine.'
          }
        />
      ) : (
        <ListCard style={{ marginTop: S.sm }}>
          <DragSortProvider
            ids={exercises.map((ex) => ex.id)}
            step={rowH}
            scrollRef={scrollRef}
            onReorder={async (ids) => {
              await setExerciseOrder(db, 'routine_exercises', ids);
              await reload();
            }}>
            {exercises.map((ex, i) => (
              <DraggableRow
                key={ex.id}
                id={ex.id}
                last={i === exercises.length - 1}
                onHeight={i === 0 ? setRowH : undefined}
                head={
                  <>
                    <ExerciseImage name={ex.name} equipment={ex.equipment} size={40} radius={9} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={text.strong} numberOfLines={2}>
                        {ex.name}
                      </Text>
                      <Text style={text.faint} numberOfLines={1}>
                        {ex.muscle} · {ex.equipment}
                      </Text>
                    </View>
                  </>
                }
                action={
                  <IconButton
                    icon="close"
                    label={`Remove ${ex.name}`}
                    color={C.textFaint}
                    size={16}
                    onPress={async () => {
                      await removeRoutineExercise(db, ex.id);
                      await reload();
                    }}
                  />
                }>
                <View style={styles.stepper}>
                  <IconButton
                    icon="remove"
                    label={`One set less for ${ex.name}`}
                    size={16}
                    onPress={async () => {
                      await setRoutineExerciseSets(db, ex.id, ex.target_sets - 1);
                      await reload();
                    }}
                  />
                  <Text style={styles.stepperValue}>{plural(ex.target_sets, 'set')}</Text>
                  <IconButton
                    icon="add"
                    label={`One set more for ${ex.name}`}
                    size={16}
                    onPress={async () => {
                      await setRoutineExerciseSets(db, ex.id, ex.target_sets + 1);
                      await reload();
                    }}
                  />
                </View>
              </DraggableRow>
            ))}
          </DragSortProvider>
        </ListCard>
      )}

      {!desktop ? (
        <Button
          label="Add exercise"
          icon="add"
          onPress={() => {
            primeKeyboard();
            router.push({ pathname: '/exercise-picker', params: { routineId: String(routine.id) } });
          }}
          style={{ marginTop: S.sm }}
        />
      ) : null}

      <View style={[styles.actions, desktop && { alignSelf: 'flex-start' }]}>
        <Button
          label="Save routine"
          icon="checkmark"
          kind="primary"
          onPress={save}
          style={desktop ? undefined : { flex: 1 }}
        />
        {exercises.length > 0 ? <Button label="Start now" icon="play" kind="ghost" onPress={start} /> : null}
      </View>
      <Text style={[text.faint, desktop ? undefined : { textAlign: 'center' }]}>
        Saving won't start a workout. Start it from the Today tab whenever you're ready.
      </Text>
    </ScrollView>
  );

  if (!desktop) return content;
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <View style={{ flex: 1 }}>{content}</View>
      <View style={styles.panel}>
        <ExerciseSearch
          exercises={library ?? []}
          pickIcon="add"
          padding={20}
          onCreate={(query) =>
            router.push({ pathname: '/exercise-new', params: { name: query, routineId: String(routine.id) } })
          }
          header={<Text style={text.h2}>Add exercise</Text>}
          onPick={async (ex) => {
            await addExerciseToRoutine(db, routine.id, ex.id);
            await reload();
          }}
        />
      </View>
    </View>
  );
}

/** A routine exercise you can hold and drag to a new place. */
function DraggableRow({
  id,
  last,
  head,
  action,
  children,
  onHeight,
}: {
  id: number;
  last: boolean;
  head: ReactNode;
  action: ReactNode;
  children: ReactNode;
  onHeight?: (h: number) => void;
}) {
  const box = useRef<React.ComponentRef<typeof Animated.View>>(null);
  const drag = useDragItem(id, box as unknown as React.RefObject<View | null>);
  return (
    <Animated.View
      ref={box}
      onLayout={onHeight ? (e) => onHeight(Math.round(e.nativeEvent.layout.height)) : undefined}
      style={[styles.dragRow, !last && styles.dragRowLine, drag.held && styles.dragRowHeld, drag.style]}>
      <View style={styles.dragTop}>
        <GestureDetector gesture={drag.gesture} touchAction="pan-y">
          <View style={styles.dragHandle} accessibilityHint="Hold and drag to move the exercise">
            {head}
          </View>
        </GestureDetector>
        {action}
      </View>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dragRow: {
    gap: S.xs,
    paddingHorizontal: S.md,
    paddingVertical: 10,
    backgroundColor: C.card,
    shadowColor: '#000',
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    userSelect: 'none',
  },
  dragRowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.sep },
  dragRowHeld: { borderRadius: R.md, borderWidth: 1, borderColor: C.accent },
  dragTop: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  dragHandle: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: S.md },
  page: { padding: S.lg, gap: 6, paddingBottom: S.xxl },
  pageDesktop: { paddingHorizontal: 40, paddingTop: S.xl, maxWidth: 760, width: '100%', alignSelf: 'center' },
  panel: { width: 360, borderLeftWidth: 1, borderLeftColor: C.border },
  nameField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.sm,
    height: 52,
    paddingHorizontal: 14,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: C.card,
  },
  nameInput: { flex: 1, color: C.text, fontSize: 19, fontFamily: F.display, letterSpacing: -0.4, paddingVertical: 0 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginLeft: 52,
    borderRadius: 18,
    backgroundColor: C.cardHi,
  },
  stepperValue: { color: C.text, fontSize: 13, fontFamily: F.semi, minWidth: 52, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: S.sm, marginTop: S.lg },
});
