// src/screens/PairingScreen.tsx
// Partner pairing flow - create or join a room

import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import auth from "@react-native-firebase/auth";
import { createRoom, joinRoom } from "../services/sync";
import * as Haptics from "expo-haptics";

type Mode = "choose" | "create" | "join";

export default function PairingScreen({ navigation }: any) {
  const [mode, setMode] = useState<Mode>("choose");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [generatedCode, setGeneratedCode] = useState("");
  const [loading, setLoading] = useState(false);

  const ensureAuth = async () => {
    if (!auth().currentUser) {
      // Anonymous auth — simple and frictionless
      try {
        await auth().signInAnonymously();
      } catch (error: any) {
        // Common setup issue: Anonymous provider not enabled in Firebase Console
        if (error?.code === "auth/admin-restricted-operation") {
          Alert.alert(
            "Firebase setup needed",
            "Anonymous sign-in is disabled for your Firebase project.\n\nFix: Firebase Console → Authentication → Sign-in method → enable “Anonymous”."
          );
          return;
        }
        throw error;
      }
    }
  };

  const handleCreate = async () => {
    if (!name.trim()) {
      Alert.alert("Name needed", "Enter your name so your partner knows it's you!");
      return;
    }

    setLoading(true);
    try {
      await ensureAuth();
      const roomCode = await createRoom(name.trim());
      setGeneratedCode(roomCode);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error: any) {
      if (error?.code === "database/permission-denied") {
        Alert.alert(
          "Firebase rules blocked",
          "Your Realtime Database security rules are denying access.\n\nFix: Firebase Console → Realtime Database → Rules (see README section “Firebase Security Rules”)."
        );
      } else {
      Alert.alert("Error", "Couldn't create room. Try again?");
      console.error(error);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    if (!name.trim()) {
      Alert.alert("Name needed", "Enter your name so your partner knows it's you!");
      return;
    }
    if (code.length !== 6) {
      Alert.alert("Invalid code", "Enter the 6-character code from your partner");
      return;
    }

    setLoading(true);
    try {
      await ensureAuth();
      const success = await joinRoom(code.trim(), name.trim());

      if (success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        navigation.replace("Drawing");
      } else {
        Alert.alert("Not found", "No room with that code. Check with your partner!");
      }
    } catch (error: any) {
      if (error.message === "Room is full") {
        Alert.alert("Room full", "This room already has two people paired!");
      } else if (error?.code === "database/permission-denied") {
        Alert.alert(
          "Firebase rules blocked",
          "Your Realtime Database security rules are denying access.\n\nFix: Firebase Console → Realtime Database → Rules (see README section “Firebase Security Rules”)."
        );
      } else {
        Alert.alert("Error", "Couldn't join. Try again?");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleContinueAfterCreate = () => {
    navigation.replace("Drawing");
  };

  // ─── Choose mode ──────────────────────────────────────────

  if (mode === "choose") {
    return (
      <View style={styles.container}>
        <View style={styles.heroSection}>
          <Text style={styles.heartEmoji}>💌</Text>
          <Text style={styles.title}>Annieversary</Text>
          <Text style={styles.subtitle}>
            Draw little notes that appear on{"\n"}your partner's home screen
          </Text>
        </View>

        <View style={styles.buttonGroup}>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => setMode("create")}
          >
            <Text style={styles.primaryButtonText}>Create a Pair</Text>
            <Text style={styles.buttonHint}>Get a code for your partner</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => setMode("join")}
          >
            <Text style={styles.secondaryButtonText}>Join with Code</Text>
            <Text style={styles.buttonHintDark}>I have a code from my partner</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ─── Create mode ──────────────────────────────────────────

  if (mode === "create") {
    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <TouchableOpacity style={styles.backButton} onPress={() => setMode("choose")}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        {!generatedCode ? (
          <View style={styles.formSection}>
            <Text style={styles.formTitle}>Create Your Pair</Text>
            <Text style={styles.formSubtitle}>
              You'll get a code to share with your partner
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Your name (e.g. Mike)"
              placeholderTextColor="#B0B0B0"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              maxLength={20}
            />

            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.disabledButton]}
              onPress={handleCreate}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.primaryButtonText}>Generate Code</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.codeSection}>
            <Text style={styles.formTitle}>Share this code!</Text>
            <Text style={styles.formSubtitle}>
              Send it to your partner so they can join
            </Text>

            <View style={styles.codeDisplay}>
              <Text style={styles.codeText}>{generatedCode}</Text>
            </View>

            <Text style={styles.waitingText}>
              Waiting for your partner to join...
            </Text>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleContinueAfterCreate}
            >
              <Text style={styles.primaryButtonText}>Continue to Drawing →</Text>
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    );
  }

  // ─── Join mode ────────────────────────────────────────────

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <TouchableOpacity style={styles.backButton} onPress={() => setMode("choose")}>
        <Text style={styles.backText}>← Back</Text>
      </TouchableOpacity>

      <View style={styles.formSection}>
        <Text style={styles.formTitle}>Join Your Partner</Text>
        <Text style={styles.formSubtitle}>Enter the code they shared with you</Text>

        <TextInput
          style={styles.input}
          placeholder="Your name"
          placeholderTextColor="#B0B0B0"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          maxLength={20}
        />

        <TextInput
          style={[styles.input, styles.codeInput]}
          placeholder="6-digit code"
          placeholderTextColor="#B0B0B0"
          value={code}
          onChangeText={(text) => setCode(text.toUpperCase())}
          autoCapitalize="characters"
          maxLength={6}
          autoCorrect={false}
        />

        <TouchableOpacity
          style={[styles.primaryButton, loading && styles.disabledButton]}
          onPress={handleJoin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.primaryButtonText}>Join & Start Drawing</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF8F9",
    paddingHorizontal: 32,
    justifyContent: "center",
  },
  backButton: {
    position: "absolute",
    top: 60,
    left: 24,
    zIndex: 10,
  },
  backText: {
    fontSize: 16,
    color: "#E8587A",
    fontWeight: "600",
  },
  heroSection: {
    alignItems: "center",
    marginBottom: 48,
  },
  heartEmoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  title: {
    fontSize: 36,
    fontWeight: "800",
    color: "#1A1A2E",
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 16,
    color: "#888",
    textAlign: "center",
    lineHeight: 24,
    marginTop: 8,
  },
  buttonGroup: {
    gap: 16,
  },
  primaryButton: {
    backgroundColor: "#E8587A",
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: "center",
    shadowColor: "#E8587A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  primaryButtonText: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "700",
  },
  buttonHint: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    marginTop: 4,
  },
  secondaryButton: {
    backgroundColor: "#FFF",
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#E8587A",
  },
  secondaryButtonText: {
    color: "#E8587A",
    fontSize: 18,
    fontWeight: "700",
  },
  buttonHintDark: {
    color: "#B0B0B0",
    fontSize: 13,
    marginTop: 4,
  },
  disabledButton: {
    opacity: 0.6,
  },
  formSection: {
    gap: 16,
  },
  formTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#1A1A2E",
    textAlign: "center",
  },
  formSubtitle: {
    fontSize: 15,
    color: "#888",
    textAlign: "center",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#FFF",
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 16,
    fontSize: 17,
    color: "#1A1A2E",
    borderWidth: 1.5,
    borderColor: "#F0E0E4",
  },
  codeInput: {
    textAlign: "center",
    fontSize: 22,
    letterSpacing: 6,
    fontWeight: "700",
  },
  codeSection: {
    alignItems: "center",
    gap: 16,
  },
  codeDisplay: {
    backgroundColor: "#FFF",
    paddingHorizontal: 32,
    paddingVertical: 24,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#E8587A",
    borderStyle: "dashed",
    marginVertical: 16,
  },
  codeText: {
    fontSize: 36,
    fontWeight: "800",
    color: "#E8587A",
    letterSpacing: 8,
  },
  waitingText: {
    fontSize: 14,
    color: "#B0B0B0",
    fontStyle: "italic",
  },
});
