// src/components/BrushPicker.tsx
// Brush size selector

import React from "react";
import { View, TouchableOpacity, StyleSheet } from "react-native";

const BRUSH_SIZES = [
  { size: 3, label: "Fine" },
  { size: 6, label: "Small" },
  { size: 12, label: "Medium" },
  { size: 20, label: "Large" },
  { size: 32, label: "Thick" },
];

interface BrushPickerProps {
  selectedSize: number;
  color: string;
  onSizeSelect: (size: number) => void;
}

export default function BrushPicker({
  selectedSize,
  color,
  onSizeSelect,
}: BrushPickerProps) {
  return (
    <View style={styles.container}>
      {BRUSH_SIZES.map(({ size }) => (
        <TouchableOpacity
          key={size}
          onPress={() => onSizeSelect(size)}
          style={[
            styles.sizeButton,
            selectedSize === size && styles.selectedButton,
          ]}
        >
          <View
            style={[
              styles.sizeDot,
              {
                width: Math.min(size, 28),
                height: Math.min(size, 28),
                borderRadius: Math.min(size, 28) / 2,
                backgroundColor: color,
              },
            ]}
          />
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 8,
  },
  sizeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.04)",
  },
  selectedButton: {
    backgroundColor: "rgba(232, 88, 122, 0.12)",
    borderWidth: 2,
    borderColor: "#E8587A",
  },
  sizeDot: {
    // Dynamic size set inline
  },
});
