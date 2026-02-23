import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";

const GAME_CARDS = [
  {
    key: "DrawGuess",
    emoji: "✏️",
    title: "Draw & Guess",
    subtitle: "One draws, one guesses",
  },
  {
    key: "WouldYouRather",
    emoji: "🤔",
    title: "Would You Rather",
    subtitle: "Pick and reveal together",
  },
  {
    key: "CouplesQuiz",
    emoji: "💞",
    title: "Couples Quiz",
    subtitle: "How well do you know each other?",
  },
] as const;

export default function GamesScreen({ navigation }: any) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Pick a game</Text>
      <Text style={styles.subtitle}>
        Play quick mini games together in your shared room.
      </Text>

      <View style={styles.grid}>
        {GAME_CARDS.map((game) => (
          <TouchableOpacity
            key={game.key}
            style={styles.card}
            onPress={() => navigation.navigate(game.key)}
            activeOpacity={0.9}
          >
            <Text style={styles.cardEmoji}>{game.emoji}</Text>
            <Text style={styles.cardTitle}>{game.title}</Text>
            <Text style={styles.cardSubtitle}>{game.subtitle}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF8F9",
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#1A1A2E",
    textAlign: "center",
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 20,
    fontSize: 15,
    color: "#666",
    textAlign: "center",
  },
  grid: {
    gap: 14,
  },
  card: {
    backgroundColor: "#FFF",
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 18,
    borderWidth: 1,
    borderColor: "rgba(232,88,122,0.2)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardEmoji: {
    fontSize: 28,
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1A1A2E",
  },
  cardSubtitle: {
    fontSize: 14,
    color: "#666",
    marginTop: 4,
  },
});
