import { useEffect, useRef, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, S } from '@/lib/theme';

/** The curve iOS sheets move with: quick off the mark, long soft landing. */
const EASE = Easing.bezier(0.32, 0.72, 0, 1);

/** Closes the sheet with its animation, then runs `then`. */
export type CloseSheet = (then?: () => void) => void;

/**
 * A bottom sheet: slides up, dims the page, and can be pulled down by its grabber
 * or header to close (a quick flick is enough). Mount it to open it; `onClose`
 * runs when it has slid away.
 */
export function Sheet({
  onClose,
  header,
  children,
  inline,
  style,
}: {
  onClose: () => void;
  /** Part that can be dragged along with the grabber (usually the title). */
  header?: ReactNode;
  children: ReactNode | ((close: CloseSheet) => ReactNode);
  /** Draw inside the current screen instead of a separate window (for the app's dialogs). */
  inline?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const y = useSharedValue(height);
  const closing = useRef(false);

  useEffect(() => {
    y.value = withTiming(0, { duration: 380, easing: EASE });
  }, [y]);

  const close: CloseSheet = (then) => {
    if (closing.current) return;
    closing.current = true;
    y.value = withTiming(height, { duration: 220, easing: EASE });
    setTimeout(then ?? onClose, 200);
  };

  const pull = usePanGesture({
    activeOffsetY: [-10, 10],
    failOffsetX: [-20, 20],
    runOnJS: true,
    onUpdate: (e) => {
      // Upwards the sheet only gives a little, like it's on a rubber band.
      y.value = e.translationY > 0 ? e.translationY : e.translationY * 0.12;
    },
    onDeactivate: (e) => {
      if (e.translationY > 90 || e.velocityY > 600) close();
      else y.value = withSpring(0, { damping: 26, stiffness: 300 });
    },
  });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - y.value / 400) }));

  const body = (
    <View style={styles.wrap}>
      <Animated.View style={[StyleSheet.absoluteFill, dimStyle]}>
        <Pressable
          style={styles.backdrop}
          onPress={() => close()}
          accessibilityRole="button"
          accessibilityLabel="Close"
          // Web: keep the press effect of global.css away from the backdrop.
          {...({ dataSet: { nopress: 'true' } } as object)}
        />
      </Animated.View>
      <Animated.View
        style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, S.xl) }, style, sheetStyle]}
        accessibilityViewIsModal>
        <GestureDetector gesture={pull} touchAction="none">
          <View style={styles.head}>
            <View style={styles.grabber} />
            {header}
          </View>
        </GestureDetector>
        {typeof children === 'function' ? children(close) : children}
      </Animated.View>
    </View>
  );

  if (inline) return <View style={[StyleSheet.absoluteFill, styles.inline]}>{body}</View>;
  return (
    <Modal visible transparent animationType="none" onRequestClose={() => close()}>
      {/* A modal is its own window, so gestures need their own root in it. */}
      <GestureHandlerRootView style={{ flex: 1 }}>{body}</GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  inline: { zIndex: 100 },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '90%',
    alignSelf: 'center',
    gap: S.sm,
    paddingHorizontal: S.lg,
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  head: { paddingTop: S.sm, paddingBottom: S.xs, gap: S.md },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: C.borderHi },
});
