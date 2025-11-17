// PASTE THIS IN BROWSER CONSOLE
// This will add detailed logging to the messages.js functions

console.log('🔧 Installing debug hooks...');

// Override the ensureThreadForUser function with logging
const originalEnsure = window.ensureThreadForUser;

// Intercept fetch/firestore calls
const originalSetDoc = window.setDoc;

// Add error listener
window.addEventListener('unhandledrejection', (event) => {
  if (event.reason?.code === 'permission-denied') {
    console.error('🚨 PERMISSION DENIED ERROR CAUGHT:');
    console.error('Message:', event.reason.message);
    console.error('Code:', event.reason.code);
    console.error('Stack:', event.reason.stack);
  }
});

console.log('✅ Debug hooks installed!');
console.log('Now try to start a conversation and watch this console.');
