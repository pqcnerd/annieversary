// App.tsx
// Main entry point with navigation setup

import React, { useEffect, useState } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StatusBar } from "react-native";

import PairingScreen from "./src/screens/PairingScreen";
import DrawingScreen from "./src/screens/DrawingScreen";
import GalleryScreen from "./src/screens/GalleryScreen";
import { getCurrentRoom } from "./src/services/sync";

const Stack = createNativeStackNavigator();

export default function App() {
  const [initialRoute, setInitialRoute] = useState<string | null>(null);

  useEffect(() => {
    // Check if already paired
    getCurrentRoom().then((room) => {
      setInitialRoute(room ? "Drawing" : "Pairing");
    });
  }, []);

  if (!initialRoute) return null; // Loading

  return (
    <NavigationContainer>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF8F9" />
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{
          headerStyle: { backgroundColor: "#FFF8F9" },
          headerTintColor: "#E8587A",
          headerTitleStyle: { fontWeight: "700" },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen
          name="Pairing"
          component={PairingScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Drawing"
          component={DrawingScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Gallery"
          component={GalleryScreen}
          options={{
            title: "Our Gallery 💕",
            headerBackTitle: "Draw",
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
