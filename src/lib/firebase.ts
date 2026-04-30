import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, connectAuthEmulator } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getStorage, connectStorageEmulator } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyCcR9K50jJNA4gjGkDvBhXL0tYO_STVEkE",
  authDomain: "enki-89357.firebaseapp.com",
  projectId: "enki-89357",
  storageBucket: "enki-89357.firebasestorage.app",
  messagingSenderId: "694907327367",
  appId: "1:694907327367:web:84209074fe0ebab6293922",
  measurementId: "G-EVW611MNT4"
};

const host = window.location.hostname;
const isProduction = host.includes("firebaseapp.com") || host.includes("web.app");

// Detecção mais ampla de rede local para emuladores
const isLocalNetwork = host === "localhost" || 
                       host === "127.0.0.1" || 
                       host.match(/^192\.168\./) || 
                       host.match(/^10\./) || 
                       host.match(/^172\.(1[6-9]|2[0-9]|3[0-1])\./);

if (isProduction) {
  // Use o próprio domínio do app para evitar problemas de particionamento de storage (iOS/PWA)
  (firebaseConfig as any).authDomain = host;
} else if (isLocalNetwork) {
  // Para emuladores
  (firebaseConfig as any).authDomain = `${host}:9099`;
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);
const googleProvider = new GoogleAuthProvider();

// Expõe diagnóstico para o AuthContext e DebugOverlay
(window as any).FIREBASE_DEBUG = {
  connected: false,
  host: host,
  config: firebaseConfig
};

if (!isProduction && isLocalNetwork) {
  try {
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
    connectStorageEmulator(storage, host, 9199);
    (window as any).FIREBASE_DEBUG.connected = true;
    console.log(`🚀 Conectado aos Emuladores Firebase em ${host}`);
  } catch (e) {
    console.error("Erro ao conectar aos emuladores:", e);
  }
}

export { app, auth, db, storage, googleProvider };
