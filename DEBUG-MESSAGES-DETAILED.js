// DEBUG SCRIPT FOR MESSAGES
// Copy and paste this ENTIRE script into browser console (F12)
// while on the Messages page

console.clear();
console.log('🔍 === MESSAGING DEBUG SCRIPT START ===\n');

// Import necessary modules
const { db, auth } = await import('./scripts/firebase.js');
const { doc, getDoc, setDoc, serverTimestamp } = await import('firebase/firestore');
const { resolveUsernameUid } = await import('./scripts/usernames.js');

// Check 1: Current user
console.log('1️⃣ CHECKING AUTHENTICATION:');
const user = auth.currentUser;
if (!user) {
  console.error('❌ Not authenticated!');
} else {
  console.log('✅ Authenticated as:', user.email);
  console.log('   UID:', user.uid);
  console.log('   Display Name:', user.displayName);
}

// Check 2: Target username resolution
console.log('\n2️⃣ CHECKING TARGET USERNAME:');
const targetUsername = 'daniaurilux';
console.log(`Looking up username: ${targetUsername}`);

const targetUid = await resolveUsernameUid(targetUsername);
if (!targetUid) {
  console.error(`❌ Username "${targetUsername}" not found!`);
} else {
  console.log('✅ Username found!');
  console.log('   Target UID:', targetUid);
}

// Check 3: Verify we can read the username document
console.log('\n3️⃣ CHECKING USERNAME DOCUMENT:');
const usernameRef = doc(db, 'usernames', targetUsername);
const usernameSnap = await getDoc(usernameRef);
console.log('Username doc exists:', usernameSnap.exists());
if (usernameSnap.exists()) {
  console.log('Username doc data:', usernameSnap.data());
}

// Check 4: Get profiles for both users
console.log('\n4️⃣ CHECKING PROFILES:');
if (user && targetUid) {
  // My profile
  const myProfileRef = doc(db, 'profiles', user.uid);
  const myProfileSnap = await getDoc(myProfileRef);
  console.log('My profile exists:', myProfileSnap.exists());
  if (myProfileSnap.exists()) {
    console.log('My profile data:', myProfileSnap.data());
  }
  
  // Target profile
  const targetProfileRef = doc(db, 'profiles', targetUid);
  const targetProfileSnap = await getDoc(targetProfileRef);
  console.log('Target profile exists:', targetProfileSnap.exists());
  if (targetProfileSnap.exists()) {
    console.log('Target profile data:', targetProfileSnap.data());
  }
}

// Check 5: Try to create thread manually
console.log('\n5️⃣ ATTEMPTING MANUAL THREAD CREATION:');
if (user && targetUid) {
  const myUid = user.uid;
  const threadId = [myUid, targetUid].sort().join('__');
  console.log('Thread ID will be:', threadId);
  
  const threadRef = doc(db, 'dmThreads', threadId);
  
  // Get profile info
  const myProfileSnap = await getDoc(doc(db, 'profiles', myUid));
  const myProfile = myProfileSnap.exists() ? myProfileSnap.data() : {};
  
  const targetProfileSnap = await getDoc(doc(db, 'profiles', targetUid));
  const targetProfile = targetProfileSnap.exists() ? targetProfileSnap.data() : {};
  
  const threadData = {
    participants: [myUid, targetUid],
    participantInfo: {
      [myUid]: {
        name: myProfile.displayName || user.displayName || 'You',
        handle: myProfile.username || '',
      },
      [targetUid]: {
        name: targetProfile.displayName || 'Target User',
        handle: targetProfile.username || targetUsername,
      },
    },
    updatedAt: serverTimestamp(),
  };
  
  console.log('Thread data to be written:');
  console.log(JSON.stringify(threadData, null, 2));
  
  console.log('\n⏳ Attempting to write to Firestore...');
  
  try {
    await setDoc(threadRef, threadData, { merge: true });
    console.log('✅ SUCCESS! Thread created!');
    console.log('Thread path:', `dmThreads/${threadId}`);
    console.log('\n🎉 Reload the page to see the conversation!');
  } catch (error) {
    console.error('❌ FAILED TO CREATE THREAD');
    console.error('Error code:', error.code);
    console.error('Error message:', error.message);
    console.error('Full error:', error);
    
    if (error.code === 'permission-denied') {
      console.log('\n🔍 PERMISSION DENIED ANALYSIS:');
      console.log('This means the Firestore rules are rejecting the write.');
      console.log('\nPossible causes:');
      console.log('1. Rules were not deployed correctly');
      console.log('2. Rules have a syntax error');
      console.log('3. The data structure doesn\'t match rule requirements');
      console.log('\nNext steps:');
      console.log('1. Go to Firebase Console → Firestore → Rules');
      console.log('2. Check if the dmThreads rules match the updated version');
      console.log('3. Try using the Rules Simulator to test this exact write');
    }
  }
}

console.log('\n🔍 === MESSAGING DEBUG SCRIPT END ===');
