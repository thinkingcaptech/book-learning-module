# Day/Night Theme Toggle - AuriLux

Your Digital Alchemy Learning Module now has a beautiful day/night theme toggle!

## Features Implemented

### 🌙 Night Mode (Default - Dark Red Theme)
- **Background**: Deep darkest maroon (#1a0a0a)
- **Text**: Parchment white (#F0F0F0)
- **Accent**: Bright gold (#D4AF37)
- **Atmosphere**: Mysterious, alchemical forge aesthetic

### ☀️ Day Mode (Parchment Theme)
- **Background**: Warm eggshell/parchment (#F5F1E8)
- **Text**: Dark maroon/black (#1a0a0a)
- **Accent**: Darker gold for contrast (#B8860B)
- **Atmosphere**: Ancient manuscript, scholarly parchment feel

## How It Works

### Toggle Button
Located in the header navigation, the theme toggle button shows:
- 🌙 **Moon icon + "Day"** in night mode (click to switch to day)
- ☀️ **Sun icon + "Night"** in day mode (click to switch to night)

### User Experience
1. Click the button to instantly switch themes
2. Theme preference is **automatically saved** to localStorage
3. Your choice persists across:
   - Page refreshes
   - Browser sessions
   - All pages in the app
   - Different devices (per browser)

### Visual Effects
- Smooth transitions between themes
- Button hover effect with gold highlight
- All UI elements adapt to the theme
- Gold accents remain prominent in both modes

## Technical Details

### Files Modified

1. **[styles/main.css](styles/main.css#L18-L26)**
   - Added CSS custom properties for light mode
   - All colors use CSS variables for easy theme switching
   - Light mode parchment colors defined

2. **[layouts/base.njk](layouts/base.njk#L87-L89)**
   - Added theme toggle button to header navigation
   - Positioned between "Jump to Day" and auth widget

3. **[scripts/app.js](scripts/app.js#L982-L1011)**
   - Theme initialization from localStorage
   - Toggle functionality
   - Button text updates
   - Theme persistence

### Color Palette

#### Dark Mode (Night)
```css
--bg-primary: #1a0a0a;       /* Darkest Maroon */
--bg-secondary: #0f0606;     /* Near Black */
--text-primary: #F0F0F0;     /* Parchment White */
--text-secondary: #C0C0C0;   /* Ash Grey */
--text-accent: #D4AF37;      /* Bright Gold */
--border-color: #3D1111;     /* Dark Maroon */
```

#### Light Mode (Day/Parchment)
```css
--bg-primary: #F5F1E8;       /* Warm Eggshell/Parchment */
--bg-secondary: #FDFBF7;     /* Lighter Parchment */
--text-primary: #1a0a0a;     /* Dark text */
--text-secondary: #3D2B1F;   /* Dark brown */
--text-accent: #B8860B;      /* Darker gold */
--border-color: #D4C4A8;     /* Warm beige */
```

### LocalStorage Key
- **Key**: `aurilux-theme`
- **Values**: `"dark"` or `"light"`
- **Default**: `"dark"` (night mode)

## Customization

### Change Default Theme
Edit [scripts/app.js:987](scripts/app.js#L987):
```javascript
const savedTheme = localStorage.getItem("aurilux-theme") || "light"; // Change to "light"
```

### Adjust Light Mode Colors
Edit [styles/main.css:19-25](styles/main.css#L19-L25):
```css
body[data-theme="light"] {
  --bg-primary: #YOUR_COLOR;
  --text-primary: #YOUR_COLOR;
  /* etc. */
}
```

### Change Button Position
The button is in [layouts/base.njk:87-89](layouts/base.njk#L87-L89). Move it within the header structure as needed.

## Browser Compatibility

✅ Works in all modern browsers:
- Chrome/Edge
- Firefox
- Safari
- Mobile browsers

✅ Uses standard localStorage API
✅ CSS custom properties (IE11+ not supported, but acceptable)
✅ Falls back gracefully if JavaScript disabled (shows default dark theme)

## User Testing Tips

1. **Toggle the theme** - Click the button and watch the instant transformation
2. **Refresh the page** - Theme should persist
3. **Open in new tab** - Same theme should apply
4. **Check all pages** - Home, login, day pages all adapt
5. **Test on mobile** - Button should be accessible in nav

## Design Philosophy

### Night Mode (Default)
- Evokes the **alchemical forge** at midnight
- **Mysterious and focused** atmosphere
- Reduces eye strain in dark environments
- Traditional occult/esoteric aesthetic

### Day Mode
- Channels **ancient illuminated manuscripts**
- **Scholarly and contemplative** feel
- Better for bright environments
- Accessible parchment-like reading experience

Both modes maintain the **gold shimmer effects** and **mystical AuriLux branding** while providing distinct atmospheres for different user preferences and lighting conditions.

---

## Summary

Your users can now choose between:
- 🌙 **Night Mode**: Deep maroon forge atmosphere
- ☀️ **Day Mode**: Warm parchment manuscript feel

The toggle is **persistent, instant, and beautifully styled** to match the AuriLux aesthetic!
