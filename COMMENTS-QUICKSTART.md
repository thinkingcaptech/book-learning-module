# Comments System - Quick Start Guide

## ⚡ Deploy in 3 Steps

### 1. Deploy Firestore Rules
```bash
cd book-learning-module
firebase deploy --only firestore:rules
```

### 2. Build & Deploy Site
```bash
npm run build
firebase deploy --only hosting
```

### 3. Test
Visit any day page (e.g., `/day-01/`) and:
- Log in
- Post a comment
- Like a comment
- Delete your comment

## ✅ What's Included

### Files Created
- `scripts/comments.js` - Comment system logic
- `styles/comments.css` - Styling
- `COMMENTS-SYSTEM.md` - Full documentation

### Files Modified
- `firestore.rules` - Security rules
- `layouts/base.njk` - HTML + imports

## 🎯 Features

- ✨ Real-time comments
- ❤️ Like/unlike
- 🗑️ Delete own comments
- 🔒 Secure (auth required)
- 📱 Mobile responsive
- 🎨 Theme-matched styling
- 500 character limit
- Live character counter

## 🗄️ Database Structure

```
/comments/{dayId}/messages/{messageId}
{
  userId: "uid",
  userName: "Display Name",
  userEmail: "email@example.com",
  text: "Comment text...",
  timestamp: ServerTimestamp,
  likes: 0,
  likedBy: []
}
```

## 🔒 Security

Firestore rules ensure:
- Only authenticated users can post
- Users can only delete their own comments
- Users can only like a comment once
- 500 character limit enforced
- Anyone can read comments

## 🐛 Troubleshooting

**Comments not showing?**
- Check browser console
- Verify you're on a day page
- Check Firebase is connected

**Can't post?**
- Make sure you're logged in
- Text must be 1-500 characters
- Check Firestore rules deployed

**Styling issues?**
- Clear browser cache
- Verify `comments.css` exists
- Check link in `base.njk`

## 📚 Full Documentation

See [COMMENTS-SYSTEM.md](COMMENTS-SYSTEM.md) for:
- Complete API reference
- Customization guide
- Security details
- Advanced features

---

**That's it!** Your community can now share reflections on each day's journey. 🎉
