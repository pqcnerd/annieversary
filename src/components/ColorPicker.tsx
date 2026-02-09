// src/components/ColorPicker.tsx
// Beautiful color picker for the drawing canvas

import React from "react";
import { View, TouchableOpacity, StyleSheet } from "react-native";

const COLORS = [
  "#1A1A2E", // Deep navy
  "#E8587A", // Rose pink
  "#FF6B6B", // Coral red
  "#FFA07A", // Light salmon
  "#FFD93D", // Warm yellow
  "#6BCB77", // Soft green
  "#4D96FF", // Sky blue
  "#9B5DE5", // Purple
  "#F15BB5", // Hot pink
  "#FFFFFF", // White
];

interface ColorPickerProps {
  selectedColor: string;
  onColorSelect: (color: string) => void;
}

export default function ColorPicker({
  selectedColor,
  onColorSelect,
}: ColorPickerProps) {
  return (
    <View style={styles.container}>
      {COLORS.map((color) => (
        <TouchableOpacity
          key={color}
          onPress={() => onColorSelect(color)}
          style={[
            styles.colorDot,
            { backgroundColor: color },
            color === "#FFFFFF" && styles.whiteBorder,
            selectedColor === color && styles.selected,
          ]}
        >
          {selectedColor === color && <View style={styles.selectedInner} />}
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  colorDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  whiteBorder: {
    borderWidth: 1.5,
    borderColor: "#E0E0E0",
  },
  selected: {
    transform: [{ scale: 1.2 }],
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  selectedInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "rgba(255,255,255,0.6)",
  },
});
