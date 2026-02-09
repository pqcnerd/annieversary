// src/services/sync.ts
// Real-time sync logic for drawing exchange between partners

import { database, storage, auth } from "./firebase";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const ROOM_KEY = "@lovenotes_room_id";

async function requireUser() {
  let user = auth().currentUser;
  if (!user) {
    // Ensure we're authenticated (anonymous auth is required for DB/Storage rules)
    await auth().signInAnonymously();
    user = auth().currentUser;
  }
  if (!user) throw new Error("Not authenticated");
  return user;
}

// ─── Room Management ───────────────────────────────────────────

/** Generate a random 6-character pairing code */
function generatePairCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // No ambiguous chars (0/O, 1/I)
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/** Create a new room and return the pairing code */
export async function createRoom(displayName: string): Promise<string> {
  const user = await requireUser();

  const code = generatePairCode();
  const roomRef = database().ref(`rooms/${code}`);

  await roomRef.set({
    createdAt: database.ServerValue.TIMESTAMP,
    slots: {
      "0": user.uid,
      "1": null,
    },
    users: {
      [user.uid]: {
        name: displayName,
        platform: Platform.OS,
        joinedAt: database.ServerValue.TIMESTAMP,
      },
    },
  });

  await AsyncStorage.setItem(ROOM_KEY, code);
  return code;
}

/** Join an existing room with a pairing code */
export async function joinRoom(
  code: string,
  displayName: string
): Promise<boolean> {
  const user = await requireUser();

  const roomCode = code.toUpperCase();
  const roomRef = database().ref(`rooms/${roomCode}`);
  const snapshot = await roomRef.once("value");

  if (!snapshot.exists()) {
    return false; // Room doesn't exist
  }

  // Atomically join by claiming one of two fixed slots.
  const claimSlot = async (slotId: "0" | "1") => {
    const slotRef = roomRef.child(`slots/${slotId}`);
    return await new Promise<boolean>((resolve, reject) => {
      slotRef.transaction(
        (current: any) => {
          if (current === user.uid) return current; // already ours
          if (current == null) return user.uid; // claim
          return; // abort
        },
        (error, didCommit) => {
          if (error) reject(error);
          else resolve(!!didCommit);
        },
        false
      );
    });
  };

  const got0 = await claimSlot("0");
  const got1 = got0 ? false : await claimSlot("1");
  if (!got0 && !got1) throw new Error("Room is full");

  // Now write this user's profile (allowed by rules at users/$uid).
  await roomRef.child(`users/${user.uid}`).set({
    name: displayName,
    platform: Platform.OS,
    joinedAt: database.ServerValue.TIMESTAMP,
  });

  await AsyncStorage.setItem(ROOM_KEY, roomCode);
  return true;
}

/** Get the current room code from local storage */
export async function getCurrentRoom(): Promise<string | null> {
  return AsyncStorage.getItem(ROOM_KEY);
}

/** Leave the current room */
export async function leaveRoom(): Promise<void> {
  const user = auth().currentUser;
  const roomCode = await getCurrentRoom();
  if (user && roomCode) {
    const roomRef = database().ref(`rooms/${roomCode}`);
    await roomRef.child(`users/${user.uid}`).remove();

    // Release any slot held by this user.
    const slotsSnap = await roomRef.child("slots").once("value");
    const slots = (slotsSnap.val() ?? {}) as Record<string, any>;
    const updates: Record<string, any> = {};
    if (slots["0"] === user.uid) updates["slots/0"] = null;
    if (slots["1"] === user.uid) updates["slots/1"] = null;
    if (Object.keys(updates).length) await roomRef.update(updates);
  }
  await AsyncStorage.removeItem(ROOM_KEY);
}

// ─── Drawing Sync ──────────────────────────────────────────────

/** Upload a drawing image and sync it to the partner */
export async function sendDrawing(
  imageBase64: string,
  backgroundColor: string = "#FFFFFF"
): Promise<void> {
  const user = await requireUser();
  const roomCode = await getCurrentRoom();
  if (!user || !roomCode) throw new Error("Not in a room");

  // Upload image to Firebase Storage
  // Avoid uuid() + crypto polyfills by using an RTDB push key.
  // This generates a unique id client-side without writing data.
  const id = database().ref().push().key ?? `${Date.now()}`;
  const filename = `drawings/${roomCode}/${id}.png`;
  const ref = storage().ref(filename);

  await ref.putString(imageBase64, "base64", {
    contentType: "image/png",
  });

  const imageUrl = await ref.getDownloadURL();

  // Update the latest drawing in the room
  const drawingData = {
    from: user.uid,
    imageUrl,
    timestamp: database.ServerValue.TIMESTAMP,
    backgroundColor,
  };

  // Set as latest (for widget) and push to history
  const roomRef = database().ref(`rooms/${roomCode}`);
  await roomRef.child("latestDrawing").set(drawingData);
  await roomRef.child("drawings").push(drawingData);
}

/** Listen for new drawings from partner */
export function onNewDrawing(
  callback: (drawing: {
    from: string;
    imageUrl: string;
    timestamp: number;
    backgroundColor: string;
  }) => void
): () => void {
  let unsubscribe: (() => void) | null = null;

  const setup = async () => {
    const roomCode = await getCurrentRoom();
    if (!roomCode) return;

    const ref = database().ref(`rooms/${roomCode}/latestDrawing`);
    const listener = ref.on("value", (snapshot) => {
      const data = snapshot.val();
      if (data) {
        callback(data);
      }
    });

    unsubscribe = () => ref.off("value", listener);
  };

  setup();

  return () => {
    if (unsubscribe) unsubscribe();
  };
}

/** Get drawing history */
export async function getDrawingHistory(): Promise<
  Array<{
    id: string;
    from: string;
    imageUrl: string;
    timestamp: number;
    backgroundColor: string;
  }>
> {
  const roomCode = await getCurrentRoom();
  if (!roomCode) return [];

  const snapshot = await database()
    .ref(`rooms/${roomCode}/drawings`)
    .orderByChild("timestamp")
    .limitToLast(50)
    .once("value");

  const drawings: any[] = [];
  snapshot.forEach((child) => {
    drawings.push({ id: child.key, ...child.val() });
    return undefined;
  });

  return drawings.reverse();
}

// ─── Partner Info ──────────────────────────────────────────────

/** Get partner's display name */
export async function getPartnerName(): Promise<string | null> {
  const user = auth().currentUser;
  const roomCode = await getCurrentRoom();
  if (!user || !roomCode) return null;

  const snapshot = await database()
    .ref(`rooms/${roomCode}/users`)
    .once("value");

  const users = snapshot.val();
  if (!users) return null;

  for (const [uid, data] of Object.entries(users) as any) {
    if (uid !== user.uid) {
      return data.name;
    }
  }

  return null;
}

/** Listen for partner connection status */
export function onPartnerStatus(
  callback: (connected: boolean, name: string | null) => void
): () => void {
  let unsubscribe: (() => void) | null = null;

  const setup = async () => {
    const user = auth().currentUser;
    const roomCode = await getCurrentRoom();
    if (!user || !roomCode) return;

    const ref = database().ref(`rooms/${roomCode}/users`);
    const listener = ref.on("value", (snapshot) => {
      const users = snapshot.val();
      if (!users) {
        callback(false, null);
        return;
      }

      for (const [uid, data] of Object.entries(users) as any) {
        if (uid !== user.uid) {
          callback(true, data.name);
          return;
        }
      }

      callback(false, null);
    });

    unsubscribe = () => ref.off("value", listener);
  };

  setup();

  return () => {
    if (unsubscribe) unsubscribe();
  };
}
