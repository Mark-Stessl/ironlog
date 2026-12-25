import { Redirect } from 'expo-router';

/** The Workout tab became Today; old links and home-screen bookmarks still work. */
export default function WorkoutRedirect() {
  return <Redirect href="/" />;
}
