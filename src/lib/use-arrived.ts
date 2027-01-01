import { type NativeStackNavigationProp, useNavigation } from "expo-router";
import { useEffect, useState } from "react";

/** A screen that never hears of it counts as arrived after this. */
const AT_MOST_MS = 1500;

/**
 * Whether the screen stands still: false while it slides in, true for good from then on. Not counted from its
 * first render: a push waits while the screen before it is still sliding.
 */
export function useArrived(): boolean {
  const navigation = useNavigation<NativeStackNavigationProp<Record<string, undefined>>>();
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    const arrive = () => setArrived(true);
    const stop = navigation.addListener("transitionEnd", arrive);
    const timer = setTimeout(arrive, AT_MOST_MS);
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [navigation]);
  return arrived;
}
