// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCPntga8E0HHo-fQrCkoUWMCTHpoAjbC5Y",
  authDomain: "controle-contratos-samu.firebaseapp.com",
  projectId: "controle-contratos-samu",
  storageBucket: "controle-contratos-samu.firebasestorage.app",
  messagingSenderId: "881887332764",
  appId: "1:881887332764:web:dadf6765456b0f8d696059",
  measurementId: "G-ENVQZDHXDH"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);