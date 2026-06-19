import React, { useEffect, useRef, useState } from "react";
import { Platform, Animated } from "react-native";

// react-native-maps Marker (native only). Must be rendered inside a <MapView>.
let Marker: any = null;
if (Platform.OS !== "web") {
  Marker = require("react-native-maps").Marker;
}

type Props = {
  latitude: number;
  longitude: number;
  title?: string;
  onPress?: () => void;
  /** Animation duration to glide from the previous point to the new one (ms). */
  duration?: number;
  children?: React.ReactNode;
};

/**
 * A map marker that GLIDES smoothly between location updates instead of
 * teleporting (the Uber/Bolt feel). Uses plain Animated + a listener (no native
 * AnimatedRegion, so it's architecture-safe). `tracksViewChanges` is turned off
 * after first paint so moving the marker every frame stays cheap on Android.
 *
 * Shared by every map (owner dashboard/tracking, rider map, customer tracking)
 * so the live dot behaves identically everywhere.
 */
export default function SmoothMarker({
  latitude,
  longitude,
  title,
  onPress,
  duration = 1000,
  children,
}: Props) {
  const animLat = useRef(new Animated.Value(latitude)).current;
  const animLng = useRef(new Animated.Value(longitude)).current;
  const [pos, setPos] = useState({ latitude, longitude });
  const [tracks, setTracks] = useState(true);
  const seeded = useRef(false);

  useEffect(() => {
    const idLat = animLat.addListener(({ value }) => setPos((p) => ({ ...p, latitude: value })));
    const idLng = animLng.addListener(({ value }) => setPos((p) => ({ ...p, longitude: value })));
    // Rasterise the custom view once, then stop re-capturing it so per-frame
    // position updates are cheap and don't flicker.
    const t = setTimeout(() => setTracks(false), 1500);
    return () => {
      animLat.removeListener(idLat);
      animLng.removeListener(idLng);
      clearTimeout(t);
    };
  }, [animLat, animLng]);

  useEffect(() => {
    if (!seeded.current) {
      seeded.current = true;
      animLat.setValue(latitude);
      animLng.setValue(longitude);
      setPos({ latitude, longitude });
      return;
    }
    Animated.timing(animLat, { toValue: latitude, duration, useNativeDriver: false }).start();
    Animated.timing(animLng, { toValue: longitude, duration, useNativeDriver: false }).start();
  }, [latitude, longitude, animLat, animLng, duration]);

  if (!Marker) return null;
  return (
    <Marker coordinate={pos} title={title} anchor={{ x: 0.5, y: 0.5 }} onPress={onPress} tracksViewChanges={tracks}>
      {children}
    </Marker>
  );
}
