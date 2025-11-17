// MESSAGING DEBUG SCRIPT
// Paste this in browser console (F12) while on the Messages page

console.log('=== MESSAGING DEBUG START ===');

// Check authentication
import { auth } from './scripts/firebase.js';
console.log('Current User:', auth.currentUser);
if (auth.currentUser) {
  console.log('  UID:', auth.currentUser.uid);
  console.log('  Email:', auth.currentUser.email);
  console.log('  Display Name:', auth.currentUser.displayName);
}

// Check Firestore connection
import { db } from './scripts/firebase.js';
import { doc, getDoc } from 'firebase/firestore';

// Test 1: Check if username exists
const testUsername = 'dani-aurilux';
console.log(`\nChecking if username "${testUsername}" exists...`);
try {
  const usernameRef = doc(db, 'usernames', testUsername);
  const usernameSnap = await getDoc(usernameRef);
  
  if (usernameSnap.exists()) {
    console.log('✅ Username exists!');
    console.log('  Target UID:', usernameSnap.data().uid);
  } else {
    console.error('❌ Username does NOT exist in database');
    console.log('  This is likely why thread creation fails');
    console.log('  You need to create a user with this username first');
  }
} catch (error) {
  console.error('Error checking username:', error);
}

// Test 2: Check your own profile
if (auth.currentUser) {
  console.log('\nChecking your profile...');
  try {
    const profileRef = doc(db, 'profiles', auth.currentUser.uid);
    const profileSnap = await getDoc(profileRef);
    
    if (profileSnap.exists()) {
      console.log('✅ Your profile exists');
      console.log('  Username:', profileSnap.data().username);
      console.log('  Display Name:', profileSnap.data().displayName);
    } else {
      console.warn('⚠️ Your profile is missing');
    }
  } catch (error) {
    console.error('Error checking profile:', error);
  }
}

// Test 3: Try to manually create a thread
console.log('\n=== Attempting manual thread creation ===');
if (auth.currentUser) {
  const targetUsername = 'dani-aurilux';
  
  // First resolve username to UID
  import { resolveUsernameUid } from './scripts/usernames.js';
  
  try {
    const targetUid = await resolveUsernameUid(targetUsername);
    
    if (!targetUid) {
      console.error(`❌ Username "${targetUsername}" not found!`);
      console.log('\nTO FIX: Create a test user account with username "dani-aurilux"');
      console.log('Or try messaging a username that actually exists in your database');
    } else {
      console.log(`✅ Found target user: ${targetUid}`);
      
      // Try to create thread
      import { setDoc, serverTimestamp } from 'firebase/firestore';
      
      const myUid = auth.currentUser.uid;
      const threadId = [myUid, targetUid].sort().join('__');
      const threadRef = doc(db, 'dmThreads', threadId);
      
      console.log(`Thread ID would be: ${threadId}`);
      
      // Get target profile
      const targetProfileRef = doc(db, 'profiles', targetUid);
      const targetProfileSnap = await getDoc(targetProfileRef);
      const targetProfile = targetProfileSnap.exists() ? targetProfileSnap.data() : {};
      
      // Get my profile
      const myProfileRef = doc(db, 'profiles', myUid);
      const myProfileSnap = await getDoc(myProfileRef);
      const myProfile = myProfileSnap.exists() ? myProfileSnap.data() : {};
      
      const threadData = {
        participants: [myUid, targetUid],
        participantInfo: {
          [myUid]: {
            name: myProfile.displayName || auth.currentUser.displayName || 'You',
            handle: myProfile.username || '',
          },
          [targetUid]: {
            name: targetProfile.displayName || 'Dani',
            handle: targetProfile.username || targetUsername,
          },
        },
        updatedAt: serverTimestamp(),
      };
      
      console.log('Attempting to create thread with data:', threadData);
      
      await setDoc(threadRef, threadData, { merge: true });
      
      console.log('✅ Thread created successfully!');
      console.log('Reload the page to see the conversation');
    }
  } catch (error) {
    console.error('❌ Thread creation failed:', error);
    console.error('Error code:', error.code);
    console.error('Error message:', error.message);
    
    if (error.code === 'permission-denied') {
      console.log('\n🔍 PERMISSION DENIED - Debugging info:');
      console.log('1. Check Firebase Console → Firestore → Rules');
      console.log('2. Verify rules were deployed (check timestamp)');
      console.log('3. Try the Rules Simulator in Firebase Console');
      console.log('4. Check if you are properly authenticated');
    }
  }
}

console.log('\n=== MESSAGING DEBUG END ===');
