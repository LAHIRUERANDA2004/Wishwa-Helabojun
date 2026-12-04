// 1) Firebase console > Project settings > Your apps > Web app: paste your config below.
// 2) Authentication > Sign-in method: enable Google. Authentication > Settings > Authorized domains: add your host.
// 3) Firestore rules (publish in console):
/* Rules are in firestore.rules - paste that file into Firestore > Rules and click Publish. */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAcf69bqo_cCRNozUePItHYGH8joyNOlC8",
  authDomain: "hela-bojun-b4155.firebaseapp.com",
  projectId: "hela-bojun-b4155",
  storageBucket: "hela-bojun-b4155.firebasestorage.app",
  messagingSenderId: "524566653488",
  appId: "1:524566653488:web:8c7fa971965e7a919a5bf5",
  measurementId: "G-E1XT313V72"
};
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = (() => { try { return initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); } catch (e) { return getFirestore(app); } })();

export const configMissing = firebaseConfig.apiKey.startsWith("YOUR_");
