import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Canvas, { CanvasRef } from "../../components/Canvas";
import { auth, database, storage } from "../../services/firebase";
import { getCurrentRoom } from "../../services/sync";
import { getRandomDrawGuessWord } from "../../data/wordList";

type DrawGuessState = {
  round: number;
  drawerUid: string;
  word: string;
  drawingUrl?: string | null;
  guessBy?: Record<string, string>;
  result?: {
    guess: string;
    isCorrect: boolean;
    guessedBy: string;
  } | null;
};

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export default function DrawGuessScreen() {
  const canvasRef = useRef<CanvasRef>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [myUid, setMyUid] = useState<string | null>(null);
  const [participants, setParticipants] = useState<string[]>([]);
  const [state, setState] = useState<DrawGuessState | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [guessInput, setGuessInput] = useState("");

  const isDrawer = useMemo(() => {
    return !!(state && myUid && state.drawerUid === myUid);
  }, [state, myUid]);

  const initRound = useCallback(
    async (targetRound: number) => {
      if (!roomCode || participants.length < 2) return;
      const drawerUid = participants[(targetRound - 1) % participants.length];
      const nextState: DrawGuessState = {
        round: targetRound,
        drawerUid,
        word: getRandomDrawGuessWord(),
        drawingUrl: null,
        guessBy: {},
        result: null,
      };
      await database().ref(`rooms/${roomCode}/game/drawGuess`).set(nextState);
    },
    [participants, roomCode]
  );

  useEffect(() => {
    const setup = async () => {
      const currentRoom = await getCurrentRoom();
      const uid = auth().currentUser?.uid ?? null;
      if (!currentRoom || !uid) {
        setLoading(false);
        return;
      }

      setRoomCode(currentRoom);
      setMyUid(uid);

      const slotsSnap = await database().ref(`rooms/${currentRoom}/slots`).once("value");
      const slots = (slotsSnap.val() ?? {}) as Record<string, string | null>;
      const users = Object.values(slots).filter(Boolean) as string[];
      setParticipants(users);

      const gameRef = database().ref(`rooms/${currentRoom}/game/drawGuess`);
      const initial = await gameRef.once("value");
      if (!initial.exists() && users.length >= 2) {
        const drawerUid = users[0];
        await gameRef.set({
          round: 1,
          drawerUid,
          word: getRandomDrawGuessWord(),
          drawingUrl: null,
          guessBy: {},
          result: null,
        });
      }

      gameRef.on("value", (snapshot) => {
        setState(snapshot.val());
        setLoading(false);
      });
    };

    setup();
    return () => {
      if (roomCode) {
        database().ref(`rooms/${roomCode}/game/drawGuess`).off();
      }
    };
  }, [roomCode]);

  const handleSendDrawing = useCallback(async () => {
    if (!roomCode || !state || !myUid) return;
    if (!canvasRef.current?.hasContent()) {
      Alert.alert("Draw first", "Sketch the word before sending it.");
      return;
    }

    setSending(true);
    try {
      const imageBase64 = await canvasRef.current.capture();
      const id = database().ref().push().key ?? `${Date.now()}`;
      const path = `gameDrawings/${roomCode}/draw-guess-${id}.png`;
      const ref = storage().ref(path);
      await ref.putString(imageBase64, "base64", { contentType: "image/png" });
      const drawingUrl = await ref.getDownloadURL();

      await database()
        .ref(`rooms/${roomCode}/game/drawGuess`)
        .update({
          drawingUrl,
          guessBy: {},
          result: null,
        });
      canvasRef.current.clear();
    } catch (error) {
      console.error(error);
      Alert.alert("Couldn't send", "Please try sending the drawing again.");
    } finally {
      setSending(false);
    }
  }, [myUid, roomCode, state]);

  const handleSubmitGuess = useCallback(async () => {
    if (!roomCode || !myUid || !state) return;
    const guess = guessInput.trim();
    if (!guess) return;

    const isCorrect = normalize(guess) === normalize(state.word);
    const nextGuesses = { ...(state.guessBy ?? {}), [myUid]: guess };

    await database()
      .ref(`rooms/${roomCode}/game/drawGuess`)
      .update({
        guessBy: nextGuesses,
        result: {
          guess,
          isCorrect,
          guessedBy: myUid,
        },
      });
    setGuessInput("");
  }, [guessInput, myUid, roomCode, state]);

  const handleNextRound = useCallback(async () => {
    if (!state) return;
    await initRound(state.round + 1);
  }, [initRound, state]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color="#E8587A" />
      </View>
    );
  }

  if (!roomCode || !myUid || participants.length < 2) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyText}>Pair with your partner first to play this game.</Text>
      </View>
    );
  }

  if (!state) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyText}>Setting up Draw & Guess...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.roundText}>Round {state.round}</Text>
      <Text style={styles.roleText}>{isDrawer ? "You are the drawer ✏️" : "You are the guesser 🕵️"}</Text>

      {isDrawer ? (
        <>
          <View style={styles.wordCard}>
            <Text style={styles.wordLabel}>Draw this word</Text>
            <Text style={styles.wordValue}>{state.word}</Text>
          </View>
          <Canvas ref={canvasRef} brushColor="#E8587A" brushSize={8} backgroundColor="#FFFFFF" />
          <View style={styles.row}>
            <TouchableOpacity style={styles.ghostButton} onPress={() => canvasRef.current?.undo()}>
              <Text style={styles.ghostButtonText}>Undo</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.ghostButton} onPress={() => canvasRef.current?.clear()}>
              <Text style={styles.ghostButtonText}>Clear</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={[styles.primaryButton, sending && styles.buttonDisabled]}
            onPress={handleSendDrawing}
            disabled={sending}
          >
            {sending ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.primaryButtonText}>Send Drawing</Text>
            )}
          </TouchableOpacity>
        </>
      ) : (
        <>
          {state.drawingUrl ? (
            <View style={styles.imageCard}>
              <Image source={{ uri: state.drawingUrl }} style={styles.image} resizeMode="contain" />
            </View>
          ) : (
            <Text style={styles.waitingText}>Waiting for your partner's drawing...</Text>
          )}
          <TextInput
            value={guessInput}
            onChangeText={setGuessInput}
            editable={!!state.drawingUrl}
            placeholder="Type your guess"
            placeholderTextColor="#999"
            style={styles.input}
          />
          <TouchableOpacity
            style={[styles.primaryButton, !state.drawingUrl && styles.buttonDisabled]}
            onPress={handleSubmitGuess}
            disabled={!state.drawingUrl}
          >
            <Text style={styles.primaryButtonText}>Submit Guess</Text>
          </TouchableOpacity>
        </>
      )}

      {state.result && (
        <View style={styles.resultCard}>
          <Text style={styles.resultTitle}>
            {state.result.isCorrect ? "Correct! 🎉" : "Not quite 💭"}
          </Text>
          <Text style={styles.resultText}>Guess: {state.result.guess}</Text>
          {!state.result.isCorrect && <Text style={styles.resultText}>Word: {state.word}</Text>}
        </View>
      )}

      <TouchableOpacity style={styles.nextButton} onPress={handleNextRound}>
        <Text style={styles.nextButtonText}>Next Round</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF8F9",
  },
  content: {
    padding: 18,
    gap: 14,
    paddingBottom: 28,
  },
  centered: {
    flex: 1,
    backgroundColor: "#FFF8F9",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 22,
  },
  emptyText: {
    color: "#666",
    textAlign: "center",
    fontSize: 15,
  },
  roundText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#E8587A",
  },
  roleText: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1A1A2E",
  },
  wordCard: {
    backgroundColor: "#FFF",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(232,88,122,0.2)",
  },
  wordLabel: {
    color: "#666",
    fontSize: 13,
  },
  wordValue: {
    marginTop: 6,
    fontSize: 26,
    fontWeight: "800",
    color: "#1A1A2E",
    textTransform: "capitalize",
  },
  row: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 10,
  },
  ghostButton: {
    backgroundColor: "rgba(0,0,0,0.06)",
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  ghostButtonText: {
    color: "#333",
    fontWeight: "700",
  },
  primaryButton: {
    backgroundColor: "#E8587A",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  imageCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.08)",
    aspectRatio: 1,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  waitingText: {
    color: "#666",
    textAlign: "center",
    marginVertical: 16,
  },
  input: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.1)",
    fontSize: 16,
    color: "#1A1A2E",
  },
  resultCard: {
    backgroundColor: "#FFF",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(232,88,122,0.22)",
  },
  resultTitle: {
    fontWeight: "800",
    fontSize: 18,
    color: "#1A1A2E",
  },
  resultText: {
    marginTop: 6,
    color: "#444",
    fontSize: 14,
  },
  nextButton: {
    backgroundColor: "rgba(232,88,122,0.15)",
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
  },
  nextButtonText: {
    color: "#E8587A",
    fontWeight: "800",
    fontSize: 15,
  },
});
