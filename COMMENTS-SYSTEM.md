# Community Comments System - AuriLux

A complete, production-ready community comment system for your 30-day learning curriculum.

## 🎯 Features Implemented

### Core Functionality
- ✅ Real-time comments using Firestore
- ✅ User authentication required to post
- ✅ Like/unlike comments
- ✅ Delete own comments
- ✅ Character limit (500 chars) with live counter
- ✅ Sorted by newest first
- ✅ Relative timestamps ("5m ago", "2h ago", etc.)
- ✅ Toast notifications for actions
- ✅ Loading states and error handling
- ✅ Responsive design (mobile-friendly)

### Security
- ✅ Firestore security rules enforce:
  - Authentication required to post/like/delete
  - Users can only delete their own comments
  - Users can only like a comment once
  - Character limit enforced server-side
  - Anyone can read comments

### UI/UX
- ✅ Matches AuriLux mystical theme
- ✅ Dark panels with light text
- ✅ Gold accents for headings
- ✅ Smooth animations
- ✅ "Login to comment" prompt for guests
- ✅ Optimistic UI updates
- ✅ Accessible (ARIA labels, semantic HTML)

## 📁 Files Created/Modified

### New Files
1. **[scripts/comments.js](scripts/comments.js)** - Complete comments system logic
2. **[styles/comments.css](styles/comments.css)** - Theme-matched styling
3. **COMMENTS-SYSTEM.md** - This documentation

### Modified Files
1. **[firestore.rules](firestore.rules)** - Added comment security rules
2. **[layouts/base.njk](layouts/base.njk)** - Added comments HTML and script imports

## 🗄️ Database Structure

### Firestore Collection Path
```
comments/{dayId}/messages/{messageId}
```

### Document Schema
```javascript
{
  userId: "string",          // Firebase Auth UID
  userName: "string",        // Display name or "Anonymous"
  userEmail: "string",       // User's email
  text: "string",            // Comment text (max 500 chars)
  timestamp: Timestamp,      // Server timestamp
  likes: number,             // Like count (default 0)
  likedBy: ["userId1", ...] // Array of user IDs who liked
}
```

### Example
```
/comments/day-01/messages/abc123
{
  userId: "user123",
  userName: "Will",
  userEmail: "will@example.com",
  text: "This lesson really opened my eyes to...",
  timestamp: Timestamp(1234567890),
  likes: 5,
  likedBy: ["user456", "user789", "user101", "user202", "user303"]
}
```

## 🔒 Firestore Security Rules

Added to [firestore.rules](firestore.rules#L12-L48):

```javascript
// Comments system rules
match /comments/{dayId}/messages/{messageId} {
  // Anyone can read comments
  allow read: if true;

  // Only authenticated users can create comments
  allow create: if request.auth != null
    && request.resource.data.userId == request.auth.uid
    && request.resource.data.userName is string
    && request.resource.data.userEmail is string
    && request.resource.data.text is string
    && request.resource.data.text.size() > 0
    && request.resource.data.text.size() <= 500
    && request.resource.data.likes == 0
    && request.resource.data.likedBy.size() == 0;

  // Only comment author can delete their own comments
  allow delete: if request.auth != null
    && resource.data.userId == request.auth.uid;

  // Users can update likes only
  allow update: if request.auth != null
    && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['likes', 'likedBy'])
    && (
      // Adding a like
      (request.resource.data.likes == resource.data.likes + 1
       && request.resource.data.likedBy.size() == resource.data.likedBy.size() + 1
       && request.resource.data.likedBy.hasAll(resource.data.likedBy)
       && request.resource.data.likedBy.hasAny([request.auth.uid]))
      ||
      // Removing a like
      (request.resource.data.likes == resource.data.likes - 1
       && request.resource.data.likedBy.size() == resource.data.likedBy.size() - 1
       && resource.data.likedBy.hasAll(request.resource.data.likedBy)
       && resource.data.likedBy.hasAny([request.auth.uid]))
    );
}
```

## 🚀 How It Works

### Auto-Initialization
The comments system automatically initializes on day pages:

```javascript
// Detects page type and day ID from body data attributes
if (pageType === "day" && dayId) {
  commentsInstance = new CommentsSystem(dayId);
}
```

### Real-Time Updates
Uses Firestore's `onSnapshot` for live updates:
- Comments appear instantly for all users
- Likes update in real-time
- Deletions reflect immediately

### User Flow

1. **Not Logged In**
   - See "Please log in to share reflections" message
   - Can view existing comments
   - Cannot post, like, or delete

2. **Logged In**
   - Comment form appears
   - Can type up to 500 characters
   - Character counter shows remaining space
   - Submit button disabled if empty or over limit
   - Can like/unlike any comment
   - Can delete own comments only

3. **Posting a Comment**
   - User types in textarea
   - Character count updates live
   - Click "Post Comment"
   - Button shows "Posting..." state
   - Success toast appears
   - Comment appears at top of list
   - Form clears automatically

4. **Liking a Comment**
   - Click heart icon
   - Icon changes: 🤍 → ❤️
   - Count increments
   - Click again to unlike

5. **Deleting a Comment**
   - Click "Delete" button (only on own comments)
   - Confirmation dialog appears
   - Comment removed from list
   - Success toast notification

## 🎨 Styling

### Theme Integration
- Uses existing CSS variables (`--text-primary`, `--text-accent`, etc.)
- Matches glass-panel aesthetic
- Dark background with gold accents
- Light text on dark panels (even in light mode)

### Key Classes
```css
.comments-section      /* Main container */
.comment-form          /* Form container */
.comment-item          /* Individual comment */
.btn-like              /* Like button */
.btn-delete            /* Delete button */
.comment-toast         /* Toast notifications */
```

### Responsive Behavior
- Mobile: Full-width, stacked layout
- Desktop: Optimal reading width
- Character counter repositions on mobile

## 🛠️ Deployment Steps

### 1. Deploy Firestore Rules
```bash
cd book-learning-module
firebase deploy --only firestore:rules
```

### 2. Build and Deploy Site
```bash
npm run build
firebase deploy --only hosting
```

### 3. Test
1. Open a day page (e.g., `/day-01/`)
2. Log in with test account
3. Post a comment
4. Like a comment
5. Delete your comment
6. Test on mobile device

## 📝 Usage Examples

### Posting a Comment
```javascript
// Automatically handled by the UI
// User types → clicks submit → comment saved
```

### Liking a Comment
```javascript
// Click like button
// Updates Firestore with:
await updateDoc(commentRef, {
  likes: increment(1),
  likedBy: arrayUnion(currentUserId)
});
```

### Deleting a Comment
```javascript
// Click delete → confirm
await deleteDoc(commentRef);
```

## 🔧 Customization

### Change Character Limit
In [scripts/comments.js](scripts/comments.js#L32):
```javascript
this.MAX_LENGTH = 500; // Change to your desired limit
```

Also update in:
- HTML: `maxlength="500"`
- CSS: `.char-counter` display
- Firestore rules: `text.size() <= 500`

### Change Sort Order
In [scripts/comments.js](scripts/comments.js#L140):
```javascript
const q = query(this.commentsRef, orderBy("timestamp", "desc"));
// Change "desc" to "asc" for oldest first
```

### Modify Toast Duration
In [scripts/comments.js](scripts/comments.js#L321):
```javascript
setTimeout(() => {
  toast.classList.remove("show");
  setTimeout(() => toast.remove(), 300);
}, 3000); // Change 3000 to desired milliseconds
```

### Change Styling
Edit [styles/comments.css](styles/comments.css) to match your preferences.

## 🐛 Troubleshooting

### Comments Not Appearing
1. Check browser console for errors
2. Verify Firebase is initialized
3. Check Firestore rules are deployed
4. Ensure user is on a day page (not home/login)

### Can't Post Comments
1. Verify user is logged in (`currentUser` not null)
2. Check Firestore rules allow create
3. Verify text is under 500 characters
4. Check browser console for errors

### Likes Not Working
1. Verify user is authenticated
2. Check Firestore rules allow update
3. Ensure user hasn't already liked (check `likedBy` array)

### Styles Not Applied
1. Verify `comments.css` is in `/styles/` directory
2. Check it's linked in `base.njk`
3. Clear browser cache
4. Check for CSS conflicts

## 📊 Monitoring

### View Comments in Firebase Console
1. Go to Firebase Console → Firestore Database
2. Navigate to `comments` collection
3. Select a day (e.g., `day-01`)
4. View `messages` subcollection

### Query Examples
```javascript
// Get all comments for day-01
db.collection("comments").doc("day-01").collection("messages").get()

// Get comments with most likes
db.collection("comments").doc("day-01").collection("messages")
  .orderBy("likes", "desc").limit(10).get()
```

## 🔐 Security Best Practices

✅ **Implemented:**
- Server-side validation (Firestore rules)
- XSS protection (HTML escaping)
- Authentication required
- User ownership verification
- Input length limits

⚠️ **Additional Recommendations:**
- Consider rate limiting (e.g., 1 comment per minute)
- Add profanity filter if needed
- Implement comment reporting system
- Add admin moderation panel

## 📈 Future Enhancements

Possible additions:
- [ ] Edit comments (with edit history)
- [ ] Reply to comments (threading)
- [ ] Rich text formatting (Markdown)
- [ ] @mentions
- [ ] Comment reactions (beyond likes)
- [ ] Sort by: newest, oldest, most liked
- [ ] Pagination for large comment lists
- [ ] Admin moderation tools
- [ ] Report inappropriate comments

## 🎉 Summary

You now have a fully functional, production-ready community comment system that:

✨ **Enhances Community**
- Allows learners to share insights
- Builds engagement across the 30-day journey
- Creates accountability and support

🔒 **Secure & Reliable**
- Firestore security rules enforce all constraints
- Real-time updates with onSnapshot
- Error handling and user feedback

🎨 **Beautiful & Accessible**
- Matches AuriLux mystical aesthetic
- Responsive design
- Smooth animations
- Works in both light and dark modes

**Ready to deploy!** Just run `firebase deploy` and your community can start sharing reflections.

---

For questions or issues, check the browser console for errors and refer to the Firebase documentation.
