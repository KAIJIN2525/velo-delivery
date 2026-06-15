import React, { useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { type PlaceSuggestion } from "../lib/googleMaps";
import { useTheme } from "../lib/theme";

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  onPlaceSelected: (address: string, lat: number, lng: number) => void;
  placeholder?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  label?: string;
}

export default function PlacesInput({
  value,
  onChangeText,
  onPlaceSelected,
  placeholder = "Enter address...",
  icon = "location-outline",
  iconColor,
  label,
}: Props) {
  const t = useTheme();
  const searchPlaces = useAction(api.maps.searchPlaces);
  const getPlaceDetails = useAction(api.maps.getPlaceDetails);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [editing, setEditing] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChangeText = useCallback(
    (text: string) => {
      onChangeText(text);
      setShowDropdown(true);

      if (debounceRef.current) clearTimeout(debounceRef.current);

      if (text.length < 3) {
        setSuggestions([]);
        return;
      }

      debounceRef.current = setTimeout(async () => {
        setLoading(true);
        try {
          const results = await searchPlaces({ input: text });
          setSuggestions(results);
        } catch {
          setSuggestions([]);
        } finally {
          setLoading(false);
        }
      }, 350); // 350ms debounce — avoids hitting API on every keystroke
    },
    [onChangeText, searchPlaces]
  );

  async function handleSelectSuggestion(suggestion: PlaceSuggestion) {
    setShowDropdown(false);
    setSuggestions([]);
    setEditing(false); // collapse to the full wrapping read-view
    onChangeText(suggestion.description);

    // Fetch the actual coordinates for this place. Keep the suggestion text the
    // user tapped as the display address — Google's formatted_address can be a
    // shorter/different string (e.g. just "Thomas") which looks truncated.
    try {
      const details = await getPlaceDetails({ placeId: suggestion.placeId });
      if (details) {
        onPlaceSelected(suggestion.description, details.lat, details.lng);
        return;
      }
    } catch {
      // fall through to fallback
    }
    // Fallback: use the description text without coordinates
    onPlaceSelected(suggestion.description, 0, 0);
  }

  const accentColor = iconColor ?? t.textSecondary;

  function clear() {
    onChangeText("");
    onPlaceSelected("", 0, 0);
    setSuggestions([]);
    setShowDropdown(false);
    setEditing(false);
  }

  // Once an address is settled (has a value and the user isn't typing), show it
  // as a full wrapping read-view so long addresses are readable, not truncated.
  const showReadView = !!value && !editing;

  return (
    <View>
      {label && (
        <Text style={[styles.label, { color: t.textSecondary }]}>{label}</Text>
      )}

      {showReadView ? (
        <TouchableOpacity
          style={[styles.inputRow, { alignItems: "flex-start", borderColor: t.border, backgroundColor: t.bgSecondary }]}
          activeOpacity={0.7}
          onPress={() => setEditing(true)}
        >
          <Ionicons name={icon} size={16} color={accentColor} style={[styles.icon, { marginTop: 14 }]} />
          <Text style={[styles.input, { color: t.text }]}>{value}</Text>
          <TouchableOpacity
            onPress={clear}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{ marginTop: 14 }}
          >
            <Ionicons name="close-circle" size={16} color={t.textTertiary} />
          </TouchableOpacity>
        </TouchableOpacity>
      ) : (
        <View
          style={[
            styles.inputRow,
            {
              borderColor: showDropdown && suggestions.length > 0 ? t.accent : t.border,
              backgroundColor: t.bgSecondary,
            },
          ]}
        >
          <Ionicons name={icon} size={16} color={accentColor} style={styles.icon} />
          <TextInput
            style={[styles.input, { color: t.text }]}
            placeholder={placeholder}
            placeholderTextColor={t.placeholder}
            value={value}
            autoFocus={editing}
            onChangeText={handleChangeText}
            onBlur={() => { setEditing(false); setTimeout(() => setShowDropdown(false), 150); }}
            onFocus={() => { setEditing(true); if (value.length >= 3) setShowDropdown(true); }}
            autoCorrect={false}
            autoCapitalize="words"
          />
          {loading && <ActivityIndicator size="small" color={t.textTertiary} style={{ marginRight: 8 }} />}
          {value.length > 0 && !loading && (
            <TouchableOpacity onPress={clear} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-circle" size={16} color={t.textTertiary} />
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Suggestions dropdown */}
      {showDropdown && suggestions.length > 0 && (
        <View
          style={[
            styles.dropdown,
            { backgroundColor: t.surface, borderColor: t.border },
          ]}
        >
          {suggestions.slice(0, 5).map((s, i) => (
            <TouchableOpacity
              key={s.placeId}
              style={[
                styles.suggestion,
                { borderBottomColor: t.border },
                i === suggestions.length - 1 && { borderBottomWidth: 0 },
              ]}
              onPress={() => handleSelectSuggestion(s)}
            >
              <Ionicons name="location-outline" size={14} color={t.textTertiary} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.suggestionMain, { color: t.text }]} numberOfLines={1}>
                  {s.mainText}
                </Text>
                {s.secondaryText ? (
                  <Text style={[styles.suggestionSub, { color: t.textSecondary }]} numberOfLines={1}>
                    {s.secondaryText}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 11, fontWeight: "700", letterSpacing: 0.5, marginBottom: 8 },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  icon: { marginRight: 8 },
  input: { flex: 1, paddingVertical: 14, fontSize: 14 },
  dropdown: {
    borderWidth: 1,
    borderRadius: 12,
    marginTop: 4,
    overflow: "hidden",
    zIndex: 100,
  },
  suggestion: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  suggestionMain: { fontSize: 13, fontWeight: "500" },
  suggestionSub: { fontSize: 11, marginTop: 1 },
});
