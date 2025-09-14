# Auto-Remembering Website

A smart, responsive single-page website that automatically saves and remembers your data with advanced features like version history, secure notes, and offline support.

## 🌟 Features

### 1. **Auto-Save Form Data**
- Automatically saves text as you type (debounced at 500ms by default)
- Restores form data when you return or reload the page
- Works with all input types: text, email, textarea, etc.
- Configurable debounce timing (100ms - 5000ms)

### 2. **UI Preferences Memory**
- **Theme**: Light, Dark, or Auto (follows system preference)
- **Font Size**: Small, Medium, Large
- **Layout**: Compact, Comfortable, Spacious
- All preferences persist across sessions

### 3. **Caret Position Restoration**
- Remembers cursor position in textareas
- Restores selection range when you return to a field
- Maintains editing context across page reloads

### 4. **Version History & Snapshots**
- Keeps last 5 timestamped snapshots automatically
- View and restore any previous version
- Smart change detection (only saves when content actually changes)
- Preview of changes in history list

### 5. **Save Status Indicator**
- Real-time status: "Ready", "Saving...", "Saved", "Error"
- Visual feedback with color-coded indicators
- Auto-hide success messages after 2 seconds

### 6. **Export & Import**
- Export all data as JSON file with timestamp
- Import data from JSON backup files
- Data validation and integrity checks
- Backup creation before major operations

### 7. **Secure Notes (PIN Protected)**
- Local PIN-based encryption using Web Crypto API (AES-GCM 256-bit)
- PIN stored as hash locally (never transmitted)
- Clear security warnings about local-only protection
- Separate encrypted storage for sensitive notes

### 8. **Offline Support**
- Service Worker with cache-first strategy
- Works completely offline after first visit
- Automatic cache updates in background
- Offline fallback pages

### 9. **Responsive & Accessible**
- Mobile-first responsive design
- Keyboard navigation support
- ARIA labels and semantic HTML
- High contrast mode support
- Focus management and tab trapping in modals

### 10. **Code Quality**
- Modular ES6 JavaScript architecture
- Comprehensive error handling
- Detailed logging and debugging
- No external dependencies (vanilla JS only)

## 📁 File Structure

```
├── index.html              # Main HTML file
├── styles.css              # CSS with CSS variables for theming
├── service-worker.js       # Service worker for offline support
├── manifest.json           # PWA manifest
├── js/
│   ├── main.js            # Main application entry point
│   ├── storage.js         # localStorage management
│   ├── ui.js              # UI management and preferences
│   ├── form.js            # Form auto-save and caret restoration
│   ├── history.js         # Version history management
│   ├── security.js        # PIN protection and encryption
│   └── export-import.js   # Data export/import functionality
└── README.md              # This file
```

## 🚀 Getting Started

### Installation

1. **Clone or download** the files to your web server
2. **Serve the files** using any web server (Apache, Nginx, or simple HTTP server)
3. **Access** `index.html` in your browser

### Local Development

```bash
# Using Python 3
python -m http.server 8000

# Using Node.js (if you have http-server installed)
npx http-server

# Using PHP
php -S localhost:8000
```

Then open `http://localhost:8000` in your browser.

## 🔧 Configuration

### Debounce Timing

To change the auto-save delay, modify the default in `js/ui.js`:

```javascript
this.preferences = {
    // ... other preferences
    debounceDelay: 500  // Change this value (100-5000ms)
};
```

Or use the Settings UI to adjust it dynamically.

### History Limit

To change the number of history entries kept, modify `js/history.js`:

```javascript
constructor(storage, ui) {
    // ...
    this.maxHistoryEntries = 5;  // Change this number
}
```

### Cache Strategy

To modify offline caching behavior, edit `service-worker.js`:

```javascript
const CACHE_NAME = 'autoremember-v1.0.0';  // Update version
const CACHE_URLS = [
    // Add or remove URLs to cache
];
```

## 🔒 Security Information

### PIN Protection
- **Algorithm**: AES-GCM 256-bit encryption
- **Key Derivation**: PBKDF2 with 100,000 iterations
- **Storage**: PIN hash stored locally, never transmitted
- **Salt**: Fixed application salt for key derivation

### Security Limitations
⚠️ **Important Security Caveats:**

1. **Local Storage Only**: All data is stored in browser's localStorage
2. **Not Server-Side Secure**: No server-side encryption or authentication
3. **Browser Dependent**: Data tied to specific browser/device
4. **PIN Recovery**: No PIN recovery mechanism - lost PIN = lost secure notes
5. **Not for Highly Sensitive Data**: Suitable for personal notes, not financial/medical data

### Recommended Use Cases
✅ **Good for:**
- Personal notes and reminders
- Draft documents and ideas
- Form data and preferences
- Non-sensitive personal information

❌ **Not recommended for:**
- Passwords or API keys
- Financial information
- Medical records
- Legal documents
- Any data requiring regulatory compliance

## 🧪 Testing the Features

### Auto-Save Testing
1. Start typing in any form field
2. Watch the save status indicator change to "Saving..."
3. Wait 500ms (or your configured delay)
4. Status should change to "Saved"
5. Refresh the page - data should be restored

### Caret Position Testing
1. Type some text in the Notes textarea
2. Click somewhere in the middle of the text
3. Refresh the page
4. Click back in the textarea - cursor should return to the same position

### Version History Testing
1. Enter some data and wait for auto-save
2. Modify the data significantly
3. Click "Show History" to see snapshots
4. Try restoring a previous version

### Secure Notes Testing
1. Click "Set PIN" and enter a 4-8 digit PIN
2. The secure note field should become available
3. Enter some text and it will auto-save encrypted
4. Click "Lock" then "Unlock" to test decryption

### Export/Import Testing
1. Enter some data across different fields
2. Click "Export Data" to download JSON file
3. Clear all data using Settings
4. Click "Import Data" and select your JSON file
5. Verify all data is restored correctly

### Offline Testing
1. Load the website normally
2. Disconnect from internet
3. Refresh the page - it should still work
4. Try using all features offline

## 🛠️ Troubleshooting

### Data Not Saving
- Check browser console for errors
- Verify localStorage is enabled
- Check if storage quota is exceeded
- Try clearing browser cache

### PIN Issues
- PIN must be 4-8 digits only
- No PIN recovery - you'll need to clear all data
- Check browser console for crypto API errors

### Offline Issues
- Ensure service worker is registered (check DevTools > Application > Service Workers)
- Clear cache and reload if updates aren't appearing
- Check network tab for failed requests

### Performance Issues
- Large amounts of data may slow down the app
- History is limited to 5 entries to prevent bloat
- Use export/import for data archival

## 🔄 Data Management

### Clearing All Data
1. Open Settings (⚙️ button)
2. Click "Clear All Data" button
3. Confirm the action
4. Page will reload with fresh state

### Manual Data Clearing (Browser)
```javascript
// In browser console:
localStorage.clear();
location.reload();
```

### Storage Usage
The app monitors localStorage usage and will:
- Show warnings when approaching limits
- Automatically clean old history entries
- Provide storage usage information in exports

## 🎨 Customization

### Themes
The app uses CSS custom properties for easy theming. Modify `styles.css`:

```css
:root {
    --accent-color: #2563eb;  /* Change primary color */
    --bg-primary: #ffffff;    /* Change background */
    /* ... other variables */
}
```

### Adding New Form Fields
1. Add HTML input with `name` attribute
2. The form manager will automatically detect and save it
3. No JavaScript changes needed for basic inputs

## 📊 Browser Compatibility

- **Chrome/Edge**: Full support (recommended)
- **Firefox**: Full support
- **Safari**: Full support (iOS 11.3+)
- **Internet Explorer**: Not supported (requires ES6 modules)

### Required APIs
- localStorage
- Web Crypto API (for secure notes)
- Service Workers (for offline support)
- ES6 Modules

## 🤝 Contributing

This is a self-contained project with no external dependencies. To contribute:

1. Fork the repository
2. Make your changes
3. Test thoroughly across different browsers
4. Submit a pull request

## 📄 License

This project is open source and available under the MIT License.

## 🆘 Support

For issues or questions:
1. Check the troubleshooting section above
2. Look for errors in browser console
3. Test in incognito/private mode to rule out extensions
4. Try clearing cache and data as a last resort

---

**Made with ❤️ using vanilla JavaScript, HTML5, and CSS3**

