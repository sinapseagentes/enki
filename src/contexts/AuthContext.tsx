import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, signInAnonymously, setPersistence, browserLocalPersistence } from "firebase/auth";
import type { User } from "firebase/auth";
import { auth, googleProvider, db } from "../lib/firebase";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  loginWithGoogle: () => Promise<void>;
  loginAnonymously: () => Promise<void>;
  logout: () => Promise<void>;
  debugInfo: {
    host: string;
    isEmulator: boolean;
    uid: string | null;
    config: any;
  };
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [resolvingRedirect, setResolvingRedirect] = useState(false);

  useEffect(() => {
    const initAuth = async () => {
      try {
        await setPersistence(auth, browserLocalPersistence);
        
        // Check for redirect result BEFORE finishing loading
        setResolvingRedirect(true);
        const result = await getRedirectResult(auth);
        if (result?.user) {
          console.log("Redirect result found user:", result.user.uid);
          setUser(result.user);
        }
      } catch (error) {
        console.error("Auth init error:", error);
      } finally {
        setResolvingRedirect(false);
      }
    };

    initAuth();

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      console.log("Auth state changed:", currentUser ? currentUser.uid : "null");
      setUser(currentUser);
      setLoading(false);
      
      if (currentUser && currentUser.email) {
        try {
          const { doc, setDoc } = await import("firebase/firestore");
          await setDoc(doc(db, "users", currentUser.uid), {
            uid: currentUser.uid,
            email: currentUser.email,
            displayName: currentUser.displayName,
            photoURL: currentUser.photoURL,
            lastLogin: Date.now()
          }, { merge: true });
        } catch (error) {
          console.error("Error saving user profile to DB:", error);
        }
      }
    });

    return unsubscribe;
  }, []);

  const loginWithGoogle = async () => {
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || 
                     window.matchMedia("(display-mode: standalone)").matches;

    if (isMobile) {
      console.log("Mobile/PWA detectado, usando Redirect...");
      await signInWithRedirect(auth, googleProvider);
    } else {
      try {
        console.log("Desktop detectado, tentando Popup...");
        await signInWithPopup(auth, googleProvider);
      } catch (error: any) {
        console.warn("Popup falhou, tentando Redirect...", error);
        await signInWithRedirect(auth, googleProvider);
      }
    }
  };

  const loginAnonymously = async () => {
    try {
      await signInAnonymously(auth);
    } catch (error) {
      console.error("Erro no login anônimo:", error);
      throw error;
    }
  };

  const debugInfo = {
    host: window.location.hostname,
    isEmulator: !!(window as any).FIREBASE_DEBUG?.connected,
    uid: user?.uid || null,
    config: (window as any).FIREBASE_DEBUG?.config || {},
  };

  const logout = async () => {
    try {
      if (user) {
        try {
          const { updatePresence } = await import("../services/presenceService");
          await updatePresence(user.uid, false);
        } catch (e) {
          console.error("Error setting offline status on logout", e);
        }
      }
      await signOut(auth);
    } catch (error) {
      console.error("Error signing out", error);
    }
  };

  useEffect(() => {
    let heartbeatInterval: ReturnType<typeof setInterval>;

    if (user) {
      const startHeartbeat = async () => {
        try {
          const { updatePresence } = await import("../services/presenceService");
          updatePresence(user.uid, true);
          heartbeatInterval = setInterval(() => {
            updatePresence(user.uid, true);
          }, 60000);
        } catch (e) {
          console.error("Presence service failed", e);
        }
      };
      startHeartbeat();
      return () => clearInterval(heartbeatInterval);
    }
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, loading: loading || resolvingRedirect, loginWithGoogle, loginAnonymously, logout, debugInfo }}>
      {(loading || resolvingRedirect) ? (
        <div className="flex h-screen w-full items-center justify-center bg-theme-page">
          <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-theme-secondary font-bold text-sm animate-pulse uppercase tracking-widest">
              {resolvingRedirect ? "Sincronizando com Enki..." : "Carregando..."}
            </p>
          </div>
        </div>
      ) : children}
    </AuthContext.Provider>
  );
};
