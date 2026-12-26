import { useIsFocused } from 'expo-router';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

/**
 * Screen transitions for the web app. The web stack only shows and hides its
 * screens, so each screen gets a short CSS animation (see global.css) when it
 * appears. The phone app already animates natively and is left alone.
 */

/** Screens that rise from below or fade in; every other screen slides in from the right. */
const KINDS: Record<string, 'up' | 'fade'> = {
  'exercise-picker': 'up',
  'exercise-new': 'up',
  'focus/[id]': 'fade',
  year: 'fade',
};

let shown: { index: number; key: string; name: string } | null = null;
let tappedAt = 0;
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  document.addEventListener('click', () => (tappedAt = performance.now()), true);
}

type Props = {
  route: { key: string; name: string };
  navigation: { getState: () => { index: number } };
  children: ReactNode;
};

function WebScreenMotion({ route, navigation, children }: Props) {
  const focused = useIsFocused();
  const box = useRef<React.ComponentRef<typeof View>>(null);

  // Before the screen is painted, so the first frame is already the animation's first frame.
  useLayoutEffect(() => {
    if (!focused) return;
    const index = navigation.getState().index;
    const from = shown;
    // The effect can run again for a screen that is already showing: leave its animation alone.
    if (from?.key === route.key) return;
    shown = { index, key: route.key, name: route.name };
    let enter = '';
    if (from) {
      if (index > from.index) enter = KINDS[route.name] ?? 'push';
      else if (index === from.index) enter = 'fade';
      // Going back: only after a tap. The iPhone's swipe-back has its own animation.
      else if (performance.now() - tappedAt < 600) enter = KINDS[from.name] ? 'fade' : 'back';
    }
    (box.current as unknown as HTMLElement | null)?.setAttribute('data-enter', enter);
  }, [focused, navigation, route.key, route.name]);

  return (
    <View ref={box} style={styles.fill}>
      {children}
    </View>
  );
}

export const screenLayout = (props: Props) =>
  Platform.OS === 'web' ? <WebScreenMotion {...props} /> : <>{props.children}</>;

const styles = StyleSheet.create({ fill: { flex: 1 } });
