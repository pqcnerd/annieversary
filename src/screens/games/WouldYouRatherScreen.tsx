import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { WOULD_YOU_RATHER_QUESTIONS } from "../../data/wouldYouRatherData";
import { auth, database } from "../../services/firebase";
import { getCurrentRoom } from "../../services/sync";

type Choice = "A" | "B";

type WyrState = {
  questionIndex: number;
  answers: Record<string, Choice>;
  revealed: boolean;
};

export default function WouldYouRatherScreen() {
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [myUid, setMyUid] = useState<string | null>(null);
  const [participants, setParticipants] = useState<string[]>([]);
  const [state, setState] = useState<WyrState | null>(null);
  const [loading, setLoading] = useState(true);

  const question = useMemo(() => {
    if (!state) return null;
    return WOULD_YOU_RATHER_QUESTIONS[state.questionIndex % WOULD_YOU_RATHER_QUESTIONS.length];
  }, [state]);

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

      const ref = database().ref(`rooms/${currentRoom}/game/wyr`);
      const initial = await ref.once("value");
      if (!initial.exists()) {
        await ref.set({
          questionIndex: 0,
          answers: {},
          revealed: false,
        });
      }

      ref.on("value", (snapshot) => {
        setState(snapshot.val());
        setLoading(false);
      });
    };

    setup();
    return () => {
      if (roomCode) {
        database().ref(`rooms/${roomCode}/game/wyr`).off();
      }
    };
  }, [roomCode]);

  const handleChoose = async (choice: Choice) => {
    if (!roomCode || !myUid || !state) return;

    const nextAnswers = { ...(state.answers ?? {}), [myUid]: choice };
    const readyToReveal =
      participants.length > 0 && participants.every((uid) => Boolean(nextAnswers[uid]));

    await database()
      .ref(`rooms/${roomCode}/game/wyr`)
      .update({
        answers: nextAnswers,
        revealed: readyToReveal,
      });
  };

  const handleNext = async () => {
    if (!roomCode || !state) return;
    await database()
      .ref(`rooms/${roomCode}/game/wyr`)
      .set({
        questionIndex: state.questionIndex + 1,
        answers: {},
        revealed: false,
      });
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color="#E8587A" />
      </View>
    );
  }

  if (!roomCode || !myUid || participants.length < 2 || !state || !question) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyText}>Pair with your partner first to play this game.</Text>
      </View>
    );
  }

  const myChoice = state.answers?.[myUid];
  const bothAnswered = participants.every((uid) => Boolean(state.answers?.[uid]));
  const counts = Object.values(state.answers ?? {}).reduce(
    (acc, answer) => {
      if (answer === "A") acc.a += 1;
      if (answer === "B") acc.b += 1;
      return acc;
    },
    { a: 0, b: 0 }
  );

  return (
    <View style={styles.container}>
      <Text style={styles.prompt}>{question.prompt}</Text>

      <TouchableOpacity
        style={[styles.choiceCard, myChoice === "A" && styles.selectedChoice]}
        onPress={() => handleChoose("A")}
      >
        <Text style={styles.choiceLabel}>Option A</Text>
        <Text style={styles.choiceText}>{question.optionA}</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.choiceCard, myChoice === "B" && styles.selectedChoice]}
        onPress={() => handleChoose("B")}
      >
        <Text style={styles.choiceLabel}>Option B</Text>
        <Text style={styles.choiceText}>{question.optionB}</Text>
      </TouchableOpacity>

      {!bothAnswered && (
        <Text style={styles.waitingText}>
          {myChoice ? "Choice locked. Waiting for your partner..." : "Choose your answer to continue."}
        </Text>
      )}

      {state.revealed && bothAnswered && (
        <View style={styles.resultCard}>
          <Text style={styles.resultTitle}>
            {counts.a === 2 || counts.b === 2 ? "You matched! 💕" : "Different picks 😄"}
          </Text>
          <Text style={styles.resultText}>
            A: {counts.a} • B: {counts.b}
          </Text>
          <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
            <Text style={styles.nextButtonText}>Next Question</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF8F9",
    padding: 18,
    gap: 12,
  },
  centered: {
    flex: 1,
    backgroundColor: "#FFF8F9",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  emptyText: {
    color: "#666",
    textAlign: "center",
  },
  prompt: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1A1A2E",
    marginBottom: 6,
  },
  choiceCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.09)",
  },
  selectedChoice: {
    borderColor: "#E8587A",
    borderWidth: 2,
  },
  choiceLabel: {
    color: "#E8587A",
    fontWeight: "700",
    marginBottom: 4,
  },
  choiceText: {
    color: "#222",
    fontSize: 16,
    fontWeight: "600",
  },
  waitingText: {
    marginTop: 4,
    color: "#666",
    textAlign: "center",
  },
  resultCard: {
    marginTop: 10,
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(232,88,122,0.2)",
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1A1A2E",
  },
  resultText: {
    marginTop: 6,
    color: "#444",
  },
  nextButton: {
    marginTop: 12,
    borderRadius: 12,
    backgroundColor: "#E8587A",
    paddingVertical: 12,
    alignItems: "center",
  },
  nextButtonText: {
    color: "#FFF",
    fontWeight: "800",
  },
});
