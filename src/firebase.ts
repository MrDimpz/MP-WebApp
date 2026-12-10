import { initializeApp, getApps, getApp, onLog } from "firebase/app";
import {
  browserLocalPersistence,
  getAuth,
  indexedDBLocalPersistence,
  setPersistence,
} from "firebase/auth";
import { disableNetwork, doc, getDocFromServer, getFirestore } from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";
import {
  isFirestoreQuotaError,
  isFirestoreWritePaused,
  markFirestoreQuotaExhausted,
} from "./lib/firestore-quota";
import { fetchDatabaseBackendStatus } from "./lib/mysql-client";

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

if (typeof window !== "undefined") {
  setPersistence(auth, indexedDBLocalPersistence).catch(() => {
    setPersistence(auth, browserLocalPersistence).catch(() => {});
  });

  // If daily free-tier Firestore quota was already exhausted earlier today,
  // immediately keep the Firestore network offline until midnight PT reset.
  if (isFirestoreWritePaused()) {
    void disableNetwork(db).catch(() => {});
  }

  // Catch internal Firestore WriteStream resource-exhausted errors that the SDK
  // otherwise retries indefinitely with "Using maximum backoff delay" without
  // rejecting pending setDoc/updateDoc promises.
  onLog((log) => {
    if (log.type !== "@firebase/firestore") return;
    const msg = `${log.message || ""}`.toLowerCase();
    if (
      msg.includes("resource-exhausted") ||
      msg.includes("quota limit exceeded") ||
      msg.includes("quota exceeded")
    ) {
      markFirestoreQuotaExhausted(log.message);
    }
  });
}

async function testConnection() {
  if (typeof window === "undefined") return;
  // When Hostinger MySQL is configured or active, keep Firestore network completely offline
  // so zero Firestore reads/writes or quota checks ever occur.
  try {
    const status = await fetchDatabaseBackendStatus();
    if (status.connected || status.configured) {
      await disableNetwork(db).catch(() => {});
      return;
    }
  } catch {
    // ignore
  }

  const cleanPath = window.location.pathname.toLowerCase().replace(/\/+$/, "");
  const params = new URLSearchParams(window.location.search);
  if (
    cleanPath.endsWith("/overlay") ||
    params.get("overlay") === "1" ||
    params.get("clean") === "1"
  ) {
    return;
  }
  if (isFirestoreWritePaused()) {
    return;
  }
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      markFirestoreQuotaExhausted(error);
      return;
    }
    if (
      error instanceof Error &&
      error.message.includes("the client is offline")
    ) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
void testConnection();

export default app;
