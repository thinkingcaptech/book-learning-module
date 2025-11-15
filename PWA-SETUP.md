# Progressive Web App (PWA) Setup - AuriLux

Your Digital Alchemy Learning Module is now a fully-featured Progressive Web App!

## What's Been Implemented

### 1. Core PWA Features

✅ **Web App Manifest** ([manifest.json](manifest.json))
- App name: "Digital Alchemy Learning Module"
- Short name: "AuriLux"
- Standalone display mode (fullscreen app-like experience)
- Custom theme colors (#2b0f12)
- Multiple icon formats (SVG + PNG for maximum compatibility)
- Proper categorization (education, productivity)

✅ **Service Worker** ([service-worker.js](service-worker.js))
- Cache version: `aurilux-pwa-v4`
- Cache-first strategy with network fallback
- Automatic caching of visited pages
- Pre-caching of critical assets:
  - Home page
  - Offline page
  - Manifest
  - Stylesheets
  - Scripts
  - Icons and logo
- Offline fallback page for navigation requests

✅ **Offline Support**
- Custom offline page ([content/offline.njk](content/offline.njk))
- Themed to match AuriLux aesthetic
- Clear messaging about offline status
- Reconnection and navigation options

✅ **iOS PWA Support** ([layouts/base.njk](layouts/base.njk#L41-L49))
- Apple mobile web app capable
- Custom status bar styling (black-translucent)
- App title for home screen
- Apple touch icons (192px and 512px)

✅ **Install Prompt**
- Already implemented in [scripts/app.js](scripts/app.js#L972-L980)
- Service worker registration on page load
- Custom install banner (if beforeinstallprompt event is supported)

---

## Testing Your PWA

### Desktop Testing (Chrome/Edge)

1. **Open DevTools** (F12)
2. Go to the **Application** tab
3. Check the following sections:
   - **Manifest**: Should show all app details and icons
   - **Service Workers**: Should show "aurilux-pwa-v4" as activated
   - **Cache Storage**: Should show cached resources
4. **Install the app**:
   - Look for the install icon in the address bar (⊕)
   - Or go to Chrome menu > "Install AuriLux..."
5. **Test offline**:
   - In DevTools > Network tab, check "Offline"
   - Navigate to different pages
   - Should see the custom offline page when navigating to uncached pages

### Mobile Testing (Android)

1. **Open in Chrome**
2. Tap the menu (⋮) > "Add to Home screen"
3. The app will install with your custom icon
4. Launch from home screen - should open without browser chrome
5. **Test offline**:
   - Enable airplane mode
   - Open the app from home screen
   - Previously visited pages should load from cache

### Mobile Testing (iOS/Safari)

1. **Open in Safari**
2. Tap the Share button
3. Select "Add to Home Screen"
4. The app will appear on your home screen with custom icon
5. Launch from home screen - should open in standalone mode

---

## PWA Manifest Details

### Icons Configured

| Size | Type | Purpose | Path |
|------|------|---------|------|
| 512x512 | SVG | Any | `/images/icons/pwa-icon.svg` |
| 192x192 | PNG | Any, Maskable | `/images/icons/aurilux-coin-192.png` |
| 512x512 | PNG | Any, Maskable | `/images/icons/aurilux-coin-512.png` |

**Maskable icons** ensure your app icon looks good on Android adaptive icons with different shapes.

### Display Mode

**Standalone** - The app opens in its own window without browser UI, providing a native app-like experience.

---

## Cache Strategy

### Pre-cached (Available Offline Immediately)
- `/` (home page)
- `/offline/` (offline fallback)
- `/manifest.json`
- `/styles/main.css`
- `/scripts/app.js`
- `/scripts/firebase.js`
- All icon files

### Dynamically Cached
- Any page you visit gets automatically cached
- Subsequent visits load from cache (instant loading)
- Cache updates when new content is fetched

### Offline Behavior
1. **Navigation requests** (clicking links):
   - First checks cache
   - If not in cache, tries network
   - If network fails, shows `/offline/` page
2. **Resource requests** (images, scripts):
   - First checks cache
   - Falls back to network
   - If both fail, returns home page fallback

---

## Files Modified/Created

### Modified Files
1. **[manifest.json](manifest.json)**
   - Added PNG icon variants (192px, 512px)
   - Added language and direction metadata
   - Enhanced for better browser compatibility

2. **[service-worker.js](service-worker.js)**
   - Updated cache version to v4
   - Added offline page to pre-cache
   - Enhanced offline fallback logic
   - Added all icon variants to cache

3. **[layouts/base.njk](layouts/base.njk#L41-L49)**
   - Enhanced iOS PWA meta tags
   - Added Apple touch icons
   - Added status bar styling for iOS

### New Files
1. **[content/offline.njk](content/offline.njk)**
   - Custom offline page with AuriLux theming
   - Reconnection button
   - Navigation back to home

---

## Deployment

When you deploy to Firebase Hosting, the PWA will work automatically. Just ensure:

```bash
npm run build        # Build the site
firebase deploy      # Deploy to hosting
```

The service worker and manifest will be served from your domain, enabling full PWA functionality.

---

## Testing Checklist

- [ ] Service worker registers successfully (check DevTools console)
- [ ] Manifest loads without errors (DevTools > Application > Manifest)
- [ ] Icons display correctly in manifest preview
- [ ] App can be installed on desktop (Chrome/Edge)
- [ ] App can be installed on Android (Chrome)
- [ ] App can be added to home screen on iOS (Safari)
- [ ] Offline page displays when network is unavailable
- [ ] Previously visited pages load when offline
- [ ] App opens in standalone mode (no browser UI)
- [ ] Theme color matches app design
- [ ] Install prompt appears (if browser supports it)

---

## PWA Best Practices Implemented

✅ Fast loading (cache-first strategy)
✅ Works offline (service worker + offline page)
✅ Can be installed (manifest + service worker)
✅ Responsive design (viewport meta tags)
✅ Themed experience (theme-color)
✅ iOS support (Apple meta tags)
✅ Multiple icon formats (PNG + SVG)
✅ Proper fallbacks (offline page)
✅ Cache versioning (easy updates)

---

## Advanced: Updating the PWA

When you make changes and want to update the PWA:

1. **Increment the cache version** in [service-worker.js](service-worker.js#L1):
   ```javascript
   const CACHE_NAME = "aurilux-pwa-v5";  // Increment version
   ```

2. **Rebuild and deploy**:
   ```bash
   npm run build
   firebase deploy
   ```

3. **Users will automatically get updates** when they revisit the site. The service worker will:
   - Install the new version in the background
   - Activate on the next page load
   - Delete old caches

---

## Troubleshooting

### Service Worker Not Registering
- Check browser console for errors
- Ensure you're testing on HTTPS or localhost
- Clear browser cache and reload

### Install Prompt Not Showing
- Not all browsers support install prompts
- Some browsers have specific criteria (visit 2+ times, spend 30+ seconds)
- Manual install is always available via browser menu

### Offline Page Not Showing
- Ensure you've visited the offline page at least once while online
- Check that `/offline/` is in the service worker's PRECACHE_URLS
- Verify service worker is activated in DevTools

### Icons Not Displaying
- Check file paths are correct
- Ensure PNG files exist at specified paths
- Check browser console for 404 errors
- Verify manifest.json is being served correctly

---

## Resources

- [Web.dev PWA Guide](https://web.dev/progressive-web-apps/)
- [MDN PWA Documentation](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps)
- [Chrome PWA Installation](https://developer.chrome.com/docs/workbox/service-worker-overview/)
- [iOS PWA Support](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html)

---

## Summary

Your AuriLux learning platform is now a production-ready Progressive Web App with:
- ⚡ **Fast loading** through intelligent caching
- 📱 **Installable** on any device
- 🔌 **Works offline** with graceful fallbacks
- 🎨 **Native app feel** with standalone display mode
- 🍎 **iOS optimized** with proper Apple meta tags
- 🎯 **Multiple icon formats** for maximum compatibility

Users can now install AuriLux directly to their home screen and use it like a native app, with full offline support for their 30-day learning journey!
