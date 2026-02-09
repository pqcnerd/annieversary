// src/services/widget.ts
// Bridge between React Native app and native widgets (iOS/Android)

import { NativeModules, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const WIDGET_DATA_KEY = "@lovenotes_widget_data";

interface WidgetData {
  imageUrl: string;
  fromName: string;
  timestamp: number;
  backgroundColor: string;
}

/**
 * Update the widget with the latest drawing data.
 *
 * On iOS: Uses App Groups shared UserDefaults + WidgetKit reload
 * On Android: Uses SharedPreferences + AppWidgetManager update
 */
export async function updateWidget(data: WidgetData): Promise<void> {
  // Store data locally (fallback)
  await AsyncStorage.setItem(WIDGET_DATA_KEY, JSON.stringify(data));

  if (Platform.OS === "ios") {
    await updateIOSWidget(data);
  } else if (Platform.OS === "android") {
    await updateAndroidWidget(data);
  }
}

async function updateIOSWidget(data: WidgetData): Promise<void> {
  try {
    // This calls into the native iOS module (see native/ios/)
    // The native module writes to App Group shared UserDefaults
    // and triggers WidgetKit to reload the timeline
    const { LoveNotesWidgetBridge } = NativeModules;
    if (LoveNotesWidgetBridge) {
      await LoveNotesWidgetBridge.updateWidget(
        data.imageUrl,
        data.fromName,
        data.timestamp,
        data.backgroundColor
      );
    }
  } catch (error) {
    console.warn("iOS widget update failed:", error);
  }
}

async function updateAndroidWidget(data: WidgetData): Promise<void> {
  try {
    // This calls into the native Android module (see native/android/widget/)
    // The native module writes to SharedPreferences
    // and triggers AppWidgetManager to update
    const { LoveNotesWidgetModule } = NativeModules;
    if (LoveNotesWidgetModule) {
      await LoveNotesWidgetModule.updateWidget(
        data.imageUrl,
        data.fromName,
        data.timestamp,
        data.backgroundColor
      );
    }
  } catch (error) {
    console.warn("Android widget update failed:", error);
  }
}

/** Get cached widget data */
export async function getCachedWidgetData(): Promise<WidgetData | null> {
  const raw = await AsyncStorage.getItem(WIDGET_DATA_KEY);
  return raw ? JSON.parse(raw) : null;
}
