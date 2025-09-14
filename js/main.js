/**
 * Auto-Remembering Website - Main Entry Point
 * 
 * This is the main module that initializes all functionality:
 * - Auto-save form data with debouncing
 * - UI preferences (theme, font size, layout)
 * - Caret position restoration
 * - Version history management
 * - Secure notes with PIN protection
 * - Export/Import functionality
 * - Service worker registration
 */

import { StorageManager } from './storage.js';
import { UIManager } from './ui.js';
import { FormManager } from './form.js';
import { HistoryManager } from './history.js';
import { SecurityManager } from './security.js';
import { ExportImportManager } from './export-import.js';

class AutoRememberingApp {
    constructor() {
        this.storage = new StorageManager();
        this.ui = new UIManager(this.storage);
        this.form = new FormManager(this.storage, this.ui);
        this.history = new HistoryManager(this.storage, this.ui);
        this.security = new SecurityManager(this.storage, this.ui);
        this.exportImport = new ExportImportManager(this.storage, this.ui);
        
        this.isInitialized = false;
    }

    /**
     * Initialize the application
     */
    async init() {
        if (this.isInitialized) return;

        try {
            console.log('🚀 Initializing Auto-Remembering Website...');

            // Register service worker for offline functionality
            await this.registerServiceWorker();

            // Initialize all managers
            await this.ui.init();
            await this.form.init();
            await this.history.init();
            await this.security.init();
            await this.exportImport.init();

            // Set up event listeners
            this.setupEventListeners();

            // Restore saved data
            await this.restoreData();

            this.isInitialized = true;
            console.log('✅ Application initialized successfully');

        } catch (error) {
            console.error('❌ Failed to initialize application:', error);
            this.ui.showError('Failed to initialize application. Please refresh the page.');
        }
    }

    /**
     * Register service worker for offline functionality
     */
    async registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            try {
                const registration = await navigator.serviceWorker.register('/service-worker.js');
                console.log('✅ Service Worker registered:', registration);
                
                // Listen for updates
                registration.addEventListener('updatefound', () => {
                    console.log('🔄 Service Worker update found');
                });

            } catch (error) {
                console.warn('⚠️ Service Worker registration failed:', error);
            }
        }
    }

    /**
     * Set up global event listeners
     */
    setupEventListeners() {
        // Handle page visibility changes for auto-save
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.form.forceSave();
            }
        });

        // Handle beforeunload for final save
        window.addEventListener('beforeunload', (event) => {
            this.form.forceSave();
            
            // Show warning if there are unsaved changes
            if (this.form.hasUnsavedChanges()) {
                event.preventDefault();
                event.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
                return event.returnValue;
            }
        });

        // Handle keyboard shortcuts
        document.addEventListener('keydown', (event) => {
            this.handleKeyboardShortcuts(event);
        });

        // Handle storage events (for multi-tab sync)
        window.addEventListener('storage', (event) => {
            this.handleStorageChange(event);
        });
    }

    /**
     * Handle keyboard shortcuts
     */
    handleKeyboardShortcuts(event) {
        // Ctrl/Cmd + S: Force save
        if ((event.ctrlKey || event.metaKey) && event.key === 's') {
            event.preventDefault();
            this.form.forceSave();
            this.ui.showSaveStatus('saved', 'Manually saved');
        }

        // Ctrl/Cmd + E: Export data
        if ((event.ctrlKey || event.metaKey) && event.key === 'e') {
            event.preventDefault();
            this.exportImport.exportData();
        }

        // Ctrl/Cmd + ,: Open settings
        if ((event.ctrlKey || event.metaKey) && event.key === ',') {
            event.preventDefault();
            this.ui.openSettings();
        }

        // Escape: Close modals
        if (event.key === 'Escape') {
            this.ui.closeAllModals();
        }
    }

    /**
     * Handle storage changes from other tabs
     */
    handleStorageChange(event) {
        if (event.key && event.key.startsWith('autoremember_')) {
            console.log('🔄 Storage changed in another tab:', event.key);
            
            // Refresh data if it was changed in another tab
            if (event.key === 'autoremember_formData') {
                this.form.loadFormData();
            } else if (event.key === 'autoremember_preferences') {
                this.ui.loadPreferences();
            }
        }
    }

    /**
     * Restore all saved data
     */
    async restoreData() {
        try {
            // Load UI preferences first
            await this.ui.loadPreferences();
            
            // Load form data
            await this.form.loadFormData();
            
            // Load history
            await this.history.loadHistory();
            
            console.log('✅ Data restored successfully');
            
        } catch (error) {
            console.error('❌ Failed to restore data:', error);
            this.ui.showError('Failed to restore saved data');
        }
    }

    /**
     * Clear all application data
     */
    async clearAllData() {
        if (!confirm('Are you sure you want to clear all data? This action cannot be undone.')) {
            return;
        }

        try {
            await this.storage.clearAll();
            
            // Reset all managers
            this.form.reset();
            this.ui.reset();
            this.history.reset();
            this.security.reset();
            
            // Reload the page to ensure clean state
            window.location.reload();
            
        } catch (error) {
            console.error('❌ Failed to clear data:', error);
            this.ui.showError('Failed to clear data');
        }
    }

    /**
     * Get application statistics
     */
    getStats() {
        return {
            storageUsed: this.storage.getStorageUsage(),
            historyCount: this.history.getHistoryCount(),
            lastSaved: this.form.getLastSaveTime(),
            hasSecureNote: this.security.hasSecureNote(),
            isOnline: navigator.onLine
        };
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', async () => {
    window.autoRememberApp = new AutoRememberingApp();
    await window.autoRememberApp.init();
});

// Export for debugging
export { AutoRememberingApp };

