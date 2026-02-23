import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { auth, database } from "../../services/firebase";
import { getCurrentRoom } from "../../services/sync";

type QuizPhase = "setup" | "answer" | "reveal";

type PromptData = {
  question: string;
  answer: string;
};

type QuizState = {
  phase: QuizPhase;
  prompts: Record<string, PromptData>;
  partnerGuesses: Record<string, string>;
};

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export default function CouplesQuizScreen() {
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [myUid, setMyUid] = useState<string | null>(null);
  const [participants, setParticipants] = useState<string[]>([]);
  const [state, setState] = useState<QuizState | null>(null);
  const [loading, setLoading] = useState(true);

  const [questionInput, setQuestionInput] = useState("");
  const [answerInput, setAnswerInput] = useState("");
  const [guessInput, setGuessInput] = useState("");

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

      const ref = database().ref(`rooms/${currentRoom}/game/quiz`);
      const initial = await ref.once("value");
      if (!initial.exists()) {
        await ref.set({
          phase: "setup",
          prompts: {},
          partnerGuesses: {},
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
        database().ref(`rooms/${roomCode}/game/quiz`).off();
      }
    };
  }, [roomCode]);

  const partnerUid = useMemo(() => {
    if (!myUid) return null;
    return participants.find((uid) => uid !== myUid) ?? null;
  }, [myUid, participants]);

  const myPrompt = myUid && state?.prompts ? state.prompts[myUid] : null;
  const partnerPrompt = partnerUid && state?.prompts ? state.prompts[partnerUid] : null;

  const submitMyPrompt = async () => {
    if (!roomCode || !myUid || !state) return;
    if (!questionInput.trim() || !answerInput.trim()) return;

    const nextPrompts = {
      ...(state.prompts ?? {}),
      [myUid]: {
        question: questionInput.trim(),
        answer: answerInput.trim(),
      },
    };

    const promptCount = participants.filter((uid) => Boolean(nextPrompts[uid])).length;
    await database()
      .ref(`rooms/${roomCode}/game/quiz`)
      .update({
        prompts: nextPrompts,
        phase: promptCount >= participants.length ? "answer" : "setup",
      });
    setQuestionInput("");
    setAnswerInput("");
  };

  const submitGuess = async () => {
    if (!roomCode || !myUid || !state || !guessInput.trim()) return;

    const nextGuesses = {
      ...(state.partnerGuesses ?? {}),
      [myUid]: guessInput.trim(),
    };

    const guessCount = participants.filter((uid) => Boolean(nextGuesses[uid])).length;
    await database()
      .ref(`rooms/${roomCode}/game/quiz`)
      .update({
        partnerGuesses: nextGuesses,
        phase: guessCount >= participants.length ? "reveal" : "answer",
      });
    setGuessInput("");
  };

  const restartQuiz = async () => {
    if (!roomCode) return;
    await database().ref(`rooms/${roomCode}/game/quiz`).set({
      phase: "setup",
      prompts: {},
      partnerGuesses: {},
    });
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color="#E8587A" />
      </View>
    );
  }

  if (!roomCode || !myUid || participants.length < 2 || !state) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyText}>Pair with your partner first to play this game.</Text>
      </View>
    );
  }

  const partnerGuessForMe = partnerUid ? state.partnerGuesses?.[partnerUid] ?? "" : "";
  const isCorrect = Boolean(myPrompt && normalize(partnerGuessForMe) === normalize(myPrompt.answer));

  return (
    <View style={styles.container}>
      <Text style={styles.phaseText}>Phase: {state.phase.toUpperCase()}</Text>

      {state.phase === "setup" && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Write a question about you</Text>
          <Text style={styles.helper}>
            Your partner will answer this. Example: "What is my favorite snack?"
          </Text>
          <TextInput
            value={questionInput}
            onChangeText={setQuestionInput}
            placeholder="Your question"
            placeholderTextColor="#999"
            style={styles.input}
          />
          <TextInput
            value={answerInput}
            onChangeText={setAnswerInput}
            placeholder="Correct answer"
            placeholderTextColor="#999"
            style={styles.input}
          />
          <TouchableOpacity style={styles.primaryButton} onPress={submitMyPrompt}>
            <Text style={styles.primaryButtonText}>Save My Question</Text>
          </TouchableOpacity>
          <Text style={styles.helper}>
            {myPrompt ? "Saved. Waiting for your partner..." : "Waiting for both questions to be saved."}
          </Text>
        </View>
      )}

      {state.phase === "answer" && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Answer your partner's question</Text>
          <Text style={styles.questionText}>
            {partnerPrompt?.question ?? "Waiting for your partner's question..."}
          </Text>
          <TextInput
            value={guessInput}
            onChangeText={setGuessInput}
            editable={Boolean(partnerPrompt)}
            placeholder="Your answer"
            placeholderTextColor="#999"
            style={styles.input}
          />
          <TouchableOpacity
            style={[styles.primaryButton, !partnerPrompt && styles.disabled]}
            onPress={submitGuess}
            disabled={!partnerPrompt}
          >
            <Text style={styles.primaryButtonText}>Submit Answer</Text>
          </TouchableOpacity>
        </View>
      )}

      {state.phase === "reveal" && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Results</Text>

          <View style={styles.resultBlock}>
            <Text style={styles.resultLabel}>Your question</Text>
            <Text style={styles.resultText}>{myPrompt?.question}</Text>
            <Text style={styles.resultText}>Correct answer: {myPrompt?.answer}</Text>
            <Text style={styles.resultText}>Partner guessed: {partnerGuessForMe || "No answer"}</Text>
            <Text style={[styles.resultText, isCorrect ? styles.good : styles.bad]}>
              {isCorrect ? "They got it right 🎉" : "Not this round"}
            </Text>
          </View>

          <TouchableOpacity style={styles.primaryButton} onPress={restartQuiz}>
            <Text style={styles.primaryButtonText}>Play Another Round</Text>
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
  phaseText: {
    color: "#E8587A",
    fontWeight: "700",
    marginBottom: 10,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(232,88,122,0.2)",
    gap: 10,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1A1A2E",
  },
  helper: {
    color: "#666",
    fontSize: 14,
  },
  questionText: {
    color: "#222",
    fontSize: 16,
    fontWeight: "600",
  },
  input: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.1)",
    color: "#1A1A2E",
    fontSize: 15,
  },
  primaryButton: {
    backgroundColor: "#E8587A",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  primaryButtonText: {
    color: "#FFF",
    fontWeight: "800",
  },
  disabled: {
    opacity: 0.6,
  },
  resultBlock: {
    backgroundColor: "rgba(0,0,0,0.03)",
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  resultLabel: {
    color: "#E8587A",
    fontWeight: "700",
  },
  resultText: {
    color: "#333",
  },
  good: {
    color: "#1E8E3E",
    fontWeight: "700",
  },
  bad: {
    color: "#A33",
    fontWeight: "700",
  },
});
