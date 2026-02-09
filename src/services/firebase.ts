// src/services/firebase.ts
// Firebase configuration and initialization

import firebase from "@react-native-firebase/app";
import auth from "@react-native-firebase/auth";
import database from "@react-native-firebase/database";
import storage from "@react-native-firebase/storage";

// React Native Firebase reads config from:
// - Android: `google-services.json`
// - iOS: `GoogleService-Info.plist`
// You generally do not need to call `initializeApp()` manually.

export { auth, database, storage };
export default firebase;
