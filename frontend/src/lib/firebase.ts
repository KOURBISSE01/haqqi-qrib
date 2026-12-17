import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';

// ⚠️ Remplacez ces valeurs par celles de votre projet Firebase Console
// (Paramètres généraux de l'application > Vos applications > Web)
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'REMPLIR_API_KEY',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'REMPLIR.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'REMPLIR',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'REMPLIR.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || 'REMPLIR',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || 'REMPLIR',
};

let app: FirebaseApp;
if (getApps().length === 0) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApps()[0];
}

export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;
