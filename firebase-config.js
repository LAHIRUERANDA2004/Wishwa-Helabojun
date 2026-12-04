// 1) Firebase console > Project settings > Your apps > Web app: paste your config below.
// 2) Authentication > Sign-in method: enable Google. Authentication > Settings > Authorized domains: add your host.
// 3) Firestore rules (publish in console):
/*
rules_version='2';
service cloud.firestore { match /databases/{d}/documents {
  function admin(){ return request.auth!=null && request.auth.token.email=='lahirueranda082@gmail.com'; }
  match /users/{u}{ allow read: if request.auth!=null && (request.auth.uid==u || admin());
    allow create: if request.auth.uid==u; allow update, delete: if admin(); }
  match /{c}/{doc} { allow read, write: if request.auth!=null && c!='users'; }
}}
*/
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export const configMissing = firebaseConfig.apiKey.startsWith("YOUR_");
