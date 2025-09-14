/**
 * UI Manager - Handles all user interface interactions and preferences
 * 
 * Features:
 * - Theme management (light/dark/auto)
 * - Font size and layout preferences
 * - Modal management
 * - Save status indicators
 * - Accessibility features
 */

export class UIManager {
    constructor(storage) {
        this.storage = storage;
        this.elements = {};
        this.preferences = {
            theme: 'auto',
            fontSize: 'medium',
            layout: 'comfortable',
            debounceDelay: 500
        };
        this.saveStatusTimeout = null;
    }

    /**
     * Initialize UI manager
     */
    async init() {
        this.cacheElements();
        this.setupEventListeners();
        await this.loadPreferences();
        this.setupThemeDetection();
        
        console.log('✅ UI Manager initialized');
    }

    /**
     * Cache DOM elements for better performance
     */
    cacheElements() {
        this.elements = {
            // Save status
            saveStatus: document.getElementById('saveStatus'),
            
            // Settings
            settingsBtn: document.getElementById('settingsBtn'),
            settingsModal: document.getElementById('settingsModal'),
            closeSettingsBtn: document.getElementById('closeSettingsBtn'),
            themeSelect: document.getElementById('themeSelect'),
            fontSizeSelect: document.getElementById('fontSizeSelect'),
            layoutSelect: document.getElementById('layoutSelect'),
            debounceInput: document.getElementById('debounceInput'),
            clearStorageBtn: document.getElementById('clearStorageBtn'),
            
            // PIN modal
            pinModal: document.getElementById('pinModal'),
            pinModalTitle: document.getElementById('pinModalTitle'),
            pinInput: document.getElementById('pinInput'),
            pinHelp: document.getElementById('pinHelp'),
            confirmPinBtn: document.getElementById('confirmPinBtn'),
            cancelPinBtn: document.getElementById('cancelPinBtn'),
            closePinBtn: document.getElementById('closePinBtn'),
            
            // History
            showHistoryBtn: document.getElementById('showHistoryBtn'),
            historyList: document.getElementById('historyList'),
            
            // Export/Import
            exportBtn: document.getElementById('exportBtn'),
            importBtn: document.getElementById('importBtn'),
            importFile: document.getElementById('importFile')
        };
    }

    /**
     * Set up event listeners
     */
    setupEventListeners() {
        // Settings modal
        this.elements.settingsBtn?.addEventListener('click', () => this.openSettings());
        this.elements.closeSettingsBtn?.addEventListener('click', () => this.closeSettings());
        
        // Settings controls
        this.elements.themeSelect?.addEventListener('change', (e) => this.setTheme(e.target.value));
        this.elements.fontSizeSelect?.addEventListener('change', (e) => this.setFontSize(e.target.value));
        this.elements.layoutSelect?.addEventListener('change', (e) => this.setLayout(e.target.value));
        this.elements.debounceInput?.addEventListener('change', (e) => this.setDebounceDelay(parseInt(e.target.value)));
        this.elements.clearStorageBtn?.addEventListener('click', () => this.clearAllData());
        
        // PIN modal
        this.elements.cancelPinBtn?.addEventListener('click', () => this.closePinModal());
        this.elements.closePinBtn?.addEventListener('click', () => this.closePinModal());
        
        // History
        this.elements.showHistoryBtn?.addEventListener('click', () => this.toggleHistory());
        
        // Modal backdrop clicks
        this.elements.settingsModal?.addEventListener('click', (e) => {
            if (e.target === this.elements.settingsModal) {
                this.closeSettings();
            }
        });
        
        this.elements.pinModal?.addEventListener('click', (e) => {
            if (e.target === this.elements.pinModal) {
                this.closePinModal();
            }
        });
        
        // Keyboard navigation
        document.addEventListener('keydown', (e) => this.handleKeyboardNavigation(e));
    }

    /**
     * Handle keyboard navigation
     */
    handleKeyboardNavigation(event) {
        // Tab trapping in modals
        if (this.elements.settingsModal?.style.display !== 'none') {
            this.trapFocus(event, this.elements.settingsModal);
        }
        
        if (this.elements.pinModal?.style.display !== 'none') {
            this.trapFocus(event, this.elements.pinModal);
        }
    }

    /**
     * Trap focus within modal
     */
    trapFocus(event, modal) {
        if (event.key !== 'Tab') return;
        
        const focusableElements = modal.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];
        
        if (event.shiftKey) {
            if (document.activeElement === firstElement) {
                lastElement.focus();
                event.preventDefault();
            }
        } else {
            if (document.activeElement === lastElement) {
                firstElement.focus();
                event.preventDefault();
            }
        }
    }

    /**
     * Load user preferences from storage
     */
    async loadPreferences() {
        try {
            const saved = this.storage.getItem('preferences', {});
            this.preferences = { ...this.preferences, ...saved };
            
            // Apply preferences
            this.applyTheme(this.preferences.theme);
            this.applyFontSize(this.preferences.fontSize);
            this.applyLayout(this.preferences.layout);
            
            // Update UI controls
            if (this.elements.themeSelect) this.elements.themeSelect.value = this.preferences.theme;
            if (this.elements.fontSizeSelect) this.elements.fontSizeSelect.value = this.preferences.fontSize;
            if (this.elements.layoutSelect) this.elements.layoutSelect.value = this.preferences.layout;
            if (this.elements.debounceInput) this.elements.debounceInput.value = this.preferences.debounceDelay;
            
            console.log('✅ Preferences loaded:', this.preferences);
            
        } catch (error) {
            console.error('❌ Failed to load preferences:', error);
        }
    }

    /**
     * Save preferences to storage
     */
    savePreferences() {
        try {
            this.storage.setItem('preferences', this.preferences);
            console.log('💾 Preferences saved');
        } catch (error) {
            console.error('❌ Failed to save preferences:', error);
        }
    }

    /**
     * Set theme preference
     */
    setTheme(theme) {
        this.preferences.theme = theme;
        this.applyTheme(theme);
        this.savePreferences();
    }

    /**
     * Apply theme to document
     */
    applyTheme(theme) {
        const root = document.documentElement;
        
        if (theme === 'auto') {
            // Use system preference
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
        } else {
            root.setAttribute('data-theme', theme);
        }
    }

    /**
     * Set font size preference
     */
    setFontSize(fontSize) {
        this.preferences.fontSize = fontSize;
        this.applyFontSize(fontSize);
        this.savePreferences();
    }

    /**
     * Apply font size to document
     */
    applyFontSize(fontSize) {
        document.documentElement.setAttribute('data-font-size', fontSize);
    }

    /**
     * Set layout preference
     */
    setLayout(layout) {
        this.preferences.layout = layout;
        this.applyLayout(layout);
        this.savePreferences();
    }

    /**
     * Apply layout to document
     */
    applyLayout(layout) {
        document.documentElement.setAttribute('data-layout', layout);
    }

    /**
     * Set debounce delay
     */
    setDebounceDelay(delay) {
        this.preferences.debounceDelay = Math.max(100, Math.min(5000, delay));
        this.savePreferences();
        
        // Notify other components about the change
        document.dispatchEvent(new CustomEvent('debounceDelayChanged', {
            detail: { delay: this.preferences.debounceDelay }
        }));
    }

    /**
     * Get current debounce delay
     */
    getDebounceDelay() {
        return this.preferences.debounceDelay;
    }

    /**
     * Setup theme detection for auto mode
     */
    setupThemeDetection() {
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        mediaQuery.addEventListener('change', () => {
            if (this.preferences.theme === 'auto') {
                this.applyTheme('auto');
            }
        });
    }

    /**
     * Show save status
     */
    showSaveStatus(status, message = '') {
        if (!this.elements.saveStatus) return;
        
        // Clear existing timeout
        if (this.saveStatusTimeout) {
            clearTimeout(this.saveStatusTimeout);
        }
        
        // Remove all status classes
        this.elements.saveStatus.className = 'save-status';
        
        // Add new status class
        this.elements.saveStatus.classList.add(status);
        
        // Update text
        const statusText = this.elements.saveStatus.querySelector('.status-text');
        if (statusText) {
            statusText.textContent = message || this.getStatusText(status);
        }
        
        // Auto-hide success messages
        if (status === 'saved') {
            this.saveStatusTimeout = setTimeout(() => {
                this.showSaveStatus('ready');
            }, 2000);
        }
    }

    /**
     * Get status text for different states
     */
    getStatusText(status) {
        const texts = {
            ready: 'Ready',
            saving: 'Saving...',
            saved: 'Saved',
            error: 'Error saving'
        };
        return texts[status] || 'Unknown';
    }

    /**
     * Open settings modal
     */
    openSettings() {
        if (this.elements.settingsModal) {
            this.elements.settingsModal.style.display = 'flex';
            
            // Focus first input
            const firstInput = this.elements.settingsModal.querySelector('select, input, button');
            if (firstInput) {
                setTimeout(() => firstInput.focus(), 100);
            }
        }
    }

    /**
     * Close settings modal
     */
    closeSettings() {
        if (this.elements.settingsModal) {
            this.elements.settingsModal.style.display = 'none';
        }
    }

    /**
     * Open PIN modal
     */
    openPinModal(title, helpText, callback) {
        if (!this.elements.pinModal) return;
        
        this.elements.pinModalTitle.textContent = title;
        this.elements.pinHelp.textContent = helpText;
        this.elements.pinInput.value = '';
        
        // Set up callback
        this.pinCallback = callback;
        
        // Show modal
        this.elements.pinModal.style.display = 'flex';
        
        // Focus input
        setTimeout(() => this.elements.pinInput.focus(), 100);
        
        // Set up confirm button
        const confirmHandler = () => {
            const pin = this.elements.pinInput.value;
            if (pin.length >= 4 && pin.length <= 8 && /^\d+$/.test(pin)) {
                this.closePinModal();
                if (this.pinCallback) {
                    this.pinCallback(pin);
                }
            } else {
                this.showError('PIN must be 4-8 digits');
                this.elements.pinInput.focus();
            }
        };
        
        // Remove existing listeners
        this.elements.confirmPinBtn.replaceWith(this.elements.confirmPinBtn.cloneNode(true));
        this.elements.confirmPinBtn = document.getElementById('confirmPinBtn');
        
        // Add new listener
        this.elements.confirmPinBtn.addEventListener('click', confirmHandler);
        
        // Handle Enter key
        const enterHandler = (e) => {
            if (e.key === 'Enter') {
                confirmHandler();
            }
        };
        
        this.elements.pinInput.addEventListener('keydown', enterHandler);
    }

    /**
     * Close PIN modal
     */
    closePinModal() {
        if (this.elements.pinModal) {
            this.elements.pinModal.style.display = 'none';
            this.pinCallback = null;
        }
    }

    /**
     * Close all modals
     */
    closeAllModals() {
        this.closeSettings();
        this.closePinModal();
    }

    /**
     * Toggle history visibility
     */
    toggleHistory() {
        if (!this.elements.historyList) return;
        
        const isVisible = this.elements.historyList.style.display !== 'none';
        this.elements.historyList.style.display = isVisible ? 'none' : 'block';
        
        if (this.elements.showHistoryBtn) {
            this.elements.showHistoryBtn.textContent = isVisible ? 'Show History' : 'Hide History';
        }
    }

    /**
     * Show error message
     */
    showError(message) {
        // Create or update error notification
        let errorDiv = document.getElementById('errorNotification');
        
        if (!errorDiv) {
            errorDiv = document.createElement('div');
            errorDiv.id = 'errorNotification';
            errorDiv.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                background: var(--danger-color);
                color: white;
                padding: 1rem;
                border-radius: 0.5rem;
                box-shadow: var(--shadow-lg);
                z-index: 10000;
                max-width: 300px;
                word-wrap: break-word;
            `;
            document.body.appendChild(errorDiv);
        }
        
        errorDiv.textContent = message;
        errorDiv.style.display = 'block';
        
        // Auto-hide after 5 seconds
        setTimeout(() => {
            if (errorDiv) {
                errorDiv.style.display = 'none';
            }
        }, 5000);
    }

    /**
     * Show success message
     */
    showSuccess(message) {
        // Create or update success notification
        let successDiv = document.getElementById('successNotification');
        
        if (!successDiv) {
            successDiv = document.createElement('div');
            successDiv.id = 'successNotification';
            successDiv.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                background: var(--success-color);
                color: white;
                padding: 1rem;
                border-radius: 0.5rem;
                box-shadow: var(--shadow-lg);
                z-index: 10000;
                max-width: 300px;
                word-wrap: break-word;
            `;
            document.body.appendChild(successDiv);
        }
        
        successDiv.textContent = message;
        successDiv.style.display = 'block';
        
        // Auto-hide after 3 seconds
        setTimeout(() => {
            if (successDiv) {
                successDiv.style.display = 'none';
            }
        }, 3000);
    }

    /**
     * Clear all data with confirmation
     */
    async clearAllData() {
        const confirmed = confirm(
            'Are you sure you want to clear all data?\n\n' +
            'This will permanently delete:\n' +
            '• All form data\n' +
            '• Version history\n' +
            '• Secure notes\n' +
            '• Settings and preferences\n\n' +
            'This action cannot be undone.'
        );
        
        if (confirmed) {
            try {
                // Dispatch event to notify other components
                document.dispatchEvent(new CustomEvent('clearAllData'));
                this.showSuccess('All data cleared successfully');
                
                // Close settings modal
                this.closeSettings();
                
            } catch (error) {
                console.error('❌ Failed to clear data:', error);
                this.showError('Failed to clear data');
            }
        }
    }

    /**
     * Reset UI to default state
     */
    reset() {
        this.preferences = {
            theme: 'auto',
            fontSize: 'medium',
            layout: 'comfortable',
            debounceDelay: 500
        };
        
        this.applyTheme('auto');
        this.applyFontSize('medium');
        this.applyLayout('comfortable');
        
        this.showSaveStatus('ready');
        this.closeAllModals();
    }

    /**
     * Get current preferences
     */
    getPreferences() {
        return { ...this.preferences };
    }
}

