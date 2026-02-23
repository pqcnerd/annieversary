// src/screens/DrawingScreen.tsx
// Main drawing screen where users create and send their love notes

import React, { useRef, useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Animated,
  Modal,
  Image,
} from "react-native";
import Canvas, { CanvasRef } from "../components/Canvas";
import ColorPicker from "../components/ColorPicker";
import BrushPicker from "../components/BrushPicker";
import { sendDrawing, onNewDrawing, getPartnerName, leaveRoom } from "../services/sync";
import { updateWidget } from "../services/widget";
import * as Haptics from "expo-haptics";
import auth from "@react-native-firebase/auth";

const BG_COLORS = ["#FFFFFF", "#FFF5F5", "#F0F4FF", "#FFF8E7", "#F0FFF0", "#2D2D3D"];

export default function DrawingScreen({ navigation }: any) {
  const canvasRef = useRef<CanvasRef>(null);
  const [brushColor, setBrushColor] = useState("#E8587A");
  const [brushSize, setBrushSize] = useState(6);
  const [bgColor, setBgColor] = useState("#FFF5F5");
  const [sending, setSending] = useState(false);
  const [partnerName, setPartnerName] = useState<string | null>(null);
  const [lastReceived, setLastReceived] = useState<{
    imageUrl: string;
    from: string;
    timestamp: number;
    backgroundColor: string;
  } | null>(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Get partner name
  useEffect(() => {
    getPartnerName().then(setPartnerName);
  }, []);

  // Listen for incoming drawings
  useEffect(() => {
    const unsubscribe = onNewDrawing((drawing) => {
      // Ignore our own sends; only treat partner sends as "incoming".
      const myUid = auth().currentUser?.uid;
      if (myUid && drawing.from === myUid) return;

      setLastReceived(drawing);

      // Update the native widget
      updateWidget({
        imageUrl: drawing.imageUrl,
        fromName: partnerName || "Your love",
        timestamp: drawing.timestamp,
        backgroundColor: drawing.backgroundColor,
      });

      // Pulse animation to show new drawing arrived
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    });

    return unsubscribe;
  }, [partnerName]);

  const handleSend = useCallback(async () => {
    if (!canvasRef.current?.hasContent()) {
      Alert.alert("Empty Canvas", "Draw something lovely first! 💕");
      return;
    }

    setSending(true);
    try {
      const imageBase64 = await canvasRef.current.capture();
      await sendDrawing(imageBase64, bgColor);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      Alert.alert(
        "Sent! 💌",
        partnerName
          ? `Your drawing is on its way to ${partnerName}'s widget!`
          : "Your drawing has been sent!",
        [
          {
            text: "Draw Another",
            onPress: () => canvasRef.current?.clear(),
          },
          { text: "Done", style: "cancel" },
        ]
      );
    } catch (error) {
      Alert.alert("Oops", "Couldn't send the drawing. Try again?");
      console.error("Send error:", error);
    } finally {
      setSending(false);
    }
  }, [bgColor, partnerName]);

  const handleUndo = useCallback(() => {
    canvasRef.current?.undo();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const handleClear = useCallback(() => {
    Alert.alert("Clear Canvas?", "This will erase your current drawing.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: () => {
          canvasRef.current?.clear();
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        },
      },
    ]);
  }, []);

  const handleBackToHome = useCallback(() => {
    Alert.alert(
      "Back to Home?",
      "This will leave the current room on this device.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Leave room",
          style: "destructive",
          onPress: async () => {
            try {
              await leaveRoom();
            } finally {
              navigation.replace("Pairing");
            }
          },
        },
      ]
    );
  }, [navigation]);

  const handleOpenInbox = useCallback(() => {
    if (!lastReceived) {
      Alert.alert("No new note yet", "When your partner sends a note, it will show up here.");
      return;
    }
    setInboxOpen(true);
  }, [lastReceived]);

  return (
    <View style={styles.container}>
      {/* Latest note modal */}
      <Modal
        visible={inboxOpen}
        animationType="slide"
        onRequestClose={() => setInboxOpen(false)}
        transparent
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {partnerName ? `Latest from ${partnerName}` : "Latest note"}
              </Text>
              <TouchableOpacity onPress={() => setInboxOpen(false)} style={styles.modalClose}>
                <Text style={styles.modalCloseText}>Done</Text>
              </TouchableOpacity>
            </View>

            {lastReceived && (
              <View style={styles.modalBody}>
                <View
                  style={[
                    styles.modalImageFrame,
                    { backgroundColor: lastReceived.backgroundColor || "#FFF" },
                  ]}
                >
                  <Image
                    source={{ uri: lastReceived.imageUrl }}
                    style={styles.modalImage}
                    resizeMode="contain"
                  />
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Annieversary</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={handleBackToHome}
            style={styles.topButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.topButtonText}>← Home</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate("Games")}
            style={styles.topButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.topButtonText}>Games 🎮</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleOpenInbox}
            style={styles.topButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.topButtonText}>Inbox</Text>
            {lastReceived && <View style={styles.inboxDot} />}
          </TouchableOpacity>
        </View>
      </View>

      {/* Background color selector */}
      <View style={styles.bgColorRow}>
        {BG_COLORS.map((color) => (
          <TouchableOpacity
            key={color}
            onPress={() => setBgColor(color)}
            style={[
              styles.bgColorDot,
              { backgroundColor: color },
              color === "#FFFFFF" && { borderWidth: 1, borderColor: "#E0E0E0" },
              bgColor === color && styles.bgColorSelected,
            ]}
          />
        ))}
      </View>

      {/* Canvas */}
      <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
        <Canvas
          ref={canvasRef}
          brushColor={brushColor}
          brushSize={brushSize}
          backgroundColor={bgColor}
        />
      </Animated.View>

      {/* Color Picker */}
      <ColorPicker selectedColor={brushColor} onColorSelect={setBrushColor} />

      {/* Brush Size */}
      <BrushPicker
        selectedSize={brushSize}
        color={brushColor}
        onSizeSelect={setBrushSize}
      />

      {/* Action Buttons */}
      <View style={styles.actions}>
        <TouchableOpacity onPress={handleUndo} style={styles.actionButton}>
          <Text style={styles.actionText}>↩ Undo</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={handleClear} style={styles.actionButton}>
          <Text style={styles.actionText}>✕ Clear</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => navigation.navigate("Gallery")}
          style={styles.actionButton}
        >
          <Text style={styles.actionText}>📖 History</Text>
        </TouchableOpacity>
      </View>

      {/* Send Button */}
      <TouchableOpacity
        onPress={handleSend}
        disabled={sending}
        style={[styles.sendButton, sending && styles.sendButtonDisabled]}
      >
        {sending ? (
          <ActivityIndicator color="#FFF" />
        ) : (
          <Text style={styles.sendText}>Send to Widget 💌</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF8F9",
    paddingTop: 52,
    paddingHorizontal: 20,
  },
  header: {
    alignItems: "center",
    marginBottom: 12,
  },
  headerActions: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
  },
  topButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.05)",
    minWidth: 92,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  topButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#E8587A",
  },
  inboxDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#E8587A",
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1A1A2E",
    letterSpacing: -0.5,
  },
  bgColorRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 10,
    marginBottom: 16,
  },
  bgColorDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  bgColorSelected: {
    borderWidth: 2,
    borderColor: "#E8587A",
    transform: [{ scale: 1.15 }],
  },
  actions: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 16,
    marginTop: 8,
  },
  actionButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.05)",
  },
  actionText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#555",
  },
  sendButton: {
    backgroundColor: "#E8587A",
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 12,
    marginBottom: 20,
    shadowColor: "#E8587A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  sendButtonDisabled: {
    opacity: 0.6,
  },
  sendText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.3,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "center",
    padding: 18,
  },
  modalCard: {
    backgroundColor: "#FFF",
    borderRadius: 18,
    overflow: "hidden",
  },
  modalHeader: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.06)",
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1A1A2E",
  },
  modalClose: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: "rgba(232, 88, 122, 0.12)",
  },
  modalCloseText: {
    color: "#E8587A",
    fontWeight: "800",
  },
  modalBody: {
    padding: 16,
  },
  modalImageFrame: {
    borderRadius: 16,
    overflow: "hidden",
    aspectRatio: 1,
  },
  modalImage: {
    width: "100%",
    height: "100%",
  },
});
