importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyCAwEQXcUqJQKrDgMeHAyxDUvvEal1kZ7w",
  authDomain: "finanzas-c18fd.firebaseapp.com",
  projectId: "finanzas-c18fd",
  storageBucket: "finanzas-c18fd.firebasestorage.app",
  messagingSenderId: "1021569944436",
  appId: "1:1021569944436:web:582ca7aa2dfb54f803fa21",
});

const messaging = firebase.messaging();

// Notificaciones cuando la app está cerrada o en background
messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title ?? '📅 Evento hoy';
  const body  = payload.notification?.body  ?? '';
  self.registration.showNotification(title, {
    body,
    icon: '/assets/icons/logo-playa-192.png',
  });
});
