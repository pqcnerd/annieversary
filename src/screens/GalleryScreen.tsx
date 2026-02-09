// src/screens/GalleryScreen.tsx
// History of all drawings exchanged between partners

import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  Dimensions,
  ActivityIndicator,
} from "react-native";
import { getDrawingHistory } from "../services/sync";
import auth from "@react-native-firebase/auth";

const { width } = Dimensions.get("window");
const ITEM_SIZE = (width - 64) / 2;

interface Drawing {
  id: string;
  from: string;
  imageUrl: string;
  timestamp: number;
  backgroundColor: string;
}

export default function GalleryScreen() {
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDrawings();
  }, []);

  const loadDrawings = async () => {
    try {
      const history = await getDrawingHistory();
      setDrawings(history);
    } catch (error) {
      console.error("Failed to load history:", error);
    } finally {
      setLoading(false);
    }
  };

  const currentUid = auth().currentUser?.uid;

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#E8587A" />
      </View>
    );
  }

  if (drawings.length === 0) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyEmoji}>🎨</Text>
        <Text style={styles.emptyText}>No drawings yet!</Text>
        <Text style={styles.emptySubtext}>
          Start drawing to fill this gallery with love notes
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={drawings}
        numColumns={2}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        columnWrapperStyle={styles.row}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Image
              source={{ uri: item.imageUrl }}
              style={[
                styles.thumbnail,
                { backgroundColor: item.backgroundColor || "#FFF" },
              ]}
              resizeMode="cover"
            />
            <View style={styles.cardMeta}>
              <Text style={styles.cardFrom}>
                {item.from === currentUid ? "You" : "Partner"}{" "}
                {item.from === currentUid ? "→" : "←"}
              </Text>
              <Text style={styles.cardTime}>{formatTime(item.timestamp)}</Text>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF8F9",
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFF8F9",
    padding: 32,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1A1A2E",
  },
  emptySubtext: {
    fontSize: 15,
    color: "#888",
    textAlign: "center",
    marginTop: 8,
  },
  listContent: {
    padding: 24,
    paddingTop: 16,
  },
  row: {
    gap: 16,
    marginBottom: 16,
  },
  card: {
    width: ITEM_SIZE,
    borderRadius: 16,
    backgroundColor: "#FFF",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  thumbnail: {
    width: ITEM_SIZE,
    height: ITEM_SIZE,
  },
  cardMeta: {
    padding: 10,
  },
  cardFrom: {
    fontSize: 13,
    fontWeight: "600",
    color: "#E8587A",
  },
  cardTime: {
    fontSize: 12,
    color: "#B0B0B0",
    marginTop: 2,
  },
});
