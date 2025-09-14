/**
 * Export/Import Manager - Handles data export and import functionality
 * 
 * Features:
 * - Export all data as JSON file
 * - Import JSON data with validation
 * - Data integrity checks
 * - User-friendly file handling
 */

export class ExportImportManager {
    constructor(storage, ui) {
        this.storage = storage;
        this.ui = ui;
        this.exportBtn = null;
        this.importBtn = null;
        this.importFile = null;
    }

    /**
     * Initialize export/import manager
     */
    async init() {
        this.cacheElements();
        this.setupEventListeners();
        
        console.log('✅ Export/Import Manager initialized');
    }

    /**
     * Cache DOM elements
     */
    cacheElements() {
        this.exportBtn = document.getElementById('exportBtn');
        this.importBtn = document.getElementById('importBtn');
        this.importFile = document.getElementById('importFile');
    }

    /**
     * Set up event listeners
     */
    setupEventListeners() {
        this.exportBtn?.addEventListener('click', () => this.exportData());
        this.importBtn?.addEventListener('click', () => this.triggerImport());
        this.importFile?.addEventListener('change', (e) => this.handleImport(e));
    }

    /**
     * Export all application data
     */
    exportData() {
        try {
            this.ui.showSaveStatus('saving', 'Preparing export...');
            
            // Collect all data
            const exportData = {
                version: '1.0.0',
                timestamp: new Date().toISOString(),
                userAgent: navigator.userAgent,
                url: window.location.href,
                data: {
                    formData: this.storage.getItem('formData', {}),
                    preferences: this.storage.getItem('preferences', {}),
                    history: this.storage.getItem('history', []),
                    caretPositions: this.storage.getItem('caretPositions', {}),
                    pinHash: this.storage.getItem('pinHash'),
                    secureNote: this.storage.getItem('secureNote')
                },
                metadata: {
                    totalEntries: this.getTotalEntries(),
                    storageUsage: this.storage.getStorageUsage(),
                    hasSecureNote: this.storage.getItem('secureNote') !== null,
                    historyCount: (this.storage.getItem('history', [])).length
                }
            };

            // Generate filename
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const filename = `autoremember-backup-${timestamp}.json`;

            // Create and download file
            this.downloadJSON(exportData, filename);
            
            this.ui.showSaveStatus('saved', 'Export completed');
            this.ui.showSuccess(`Data exported successfully as ${filename}`);
            
            console.log('📤 Data exported successfully');
            
        } catch (error) {
            console.error('❌ Failed to export data:', error);
            this.ui.showSaveStatus('error', 'Export failed');
            this.ui.showError('Failed to export data');
        }
    }

    /**
     * Trigger file import dialog
     */
    triggerImport() {
        if (this.importFile) {
            this.importFile.click();
        }
    }

    /**
     * Handle file import
     */
    async handleImport(event) {
        const file = event.target.files[0];
        
        if (!file) return;

        try {
            this.ui.showSaveStatus('saving', 'Importing data...');
            
            // Validate file type
            if (!file.name.endsWith('.json')) {
                throw new Error('Please select a JSON file');
            }

            // Read file
            const fileContent = await this.readFile(file);
            const importData = JSON.parse(fileContent);

            // Validate import data
            const validation = this.validateImportData(importData);
            if (!validation.isValid) {
                throw new Error(`Invalid import file: ${validation.errors.join(', ')}`);
            }

            // Confirm import
            const confirmed = await this.confirmImport(importData);
            if (!confirmed) {
                this.ui.showSaveStatus('ready');
                return;
            }

            // Perform import
            await this.performImport(importData);
            
            this.ui.showSaveStatus('saved', 'Import completed');
            this.ui.showSuccess('Data imported successfully! The page will reload to apply changes.');
            
            // Reload page after short delay
            setTimeout(() => {
                window.location.reload();
            }, 2000);
            
        } catch (error) {
            console.error('❌ Failed to import data:', error);
            this.ui.showSaveStatus('error', 'Import failed');
            this.ui.showError(`Import failed: ${error.message}`);
        } finally {
            // Clear file input
            event.target.value = '';
        }
    }

    /**
     * Read file content
     */
    readFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = () => reject(new Error('Failed to read file'));
            
            reader.readAsText(file);
        });
    }

    /**
     * Validate import data structure
     */
    validateImportData(data) {
        const errors = [];

        // Check basic structure
        if (!data || typeof data !== 'object') {
            errors.push('Invalid file format');
            return { isValid: false, errors };
        }

        // Check version
        if (!data.version) {
            errors.push('Missing version information');
        }

        // Check data section
        if (!data.data || typeof data.data !== 'object') {
            errors.push('Missing or invalid data section');
        } else {
            // Validate individual data sections
            const { formData, preferences, history } = data.data;

            if (formData && typeof formData !== 'object') {
                errors.push('Invalid form data format');
            }

            if (preferences && typeof preferences !== 'object') {
                errors.push('Invalid preferences format');
            }

            if (history && !Array.isArray(history)) {
                errors.push('Invalid history format');
            }
        }

        return {
            isValid: errors.length === 0,
            errors
        };
    }

    /**
     * Confirm import with user
     */
    async confirmImport(importData) {
        const metadata = importData.metadata || {};
        const timestamp = new Date(importData.timestamp).toLocaleString();
        
        const message = `
Import Data Confirmation

File created: ${timestamp}
Version: ${importData.version || 'Unknown'}

This import contains:
• Form data: ${metadata.hasFormData !== false ? 'Yes' : 'No'}
• Preferences: ${importData.data.preferences ? 'Yes' : 'No'}
• History entries: ${metadata.historyCount || 0}
• Secure note: ${metadata.hasSecureNote ? 'Yes (encrypted)' : 'No'}

⚠️ WARNING: This will replace ALL your current data!

Current data will be permanently lost. Are you sure you want to continue?
        `.trim();

        return confirm(message);
    }

    /**
     * Perform the actual import
     */
    async performImport(importData) {
        try {
            const { data } = importData;

            // Clear existing data first
            await this.storage.clearAll();

            // Import each data type
            if (data.formData) {
                this.storage.setItem('formData', data.formData);
            }

            if (data.preferences) {
                this.storage.setItem('preferences', data.preferences);
            }

            if (data.history && Array.isArray(data.history)) {
                this.storage.setItem('history', data.history);
            }

            if (data.caretPositions) {
                this.storage.setItem('caretPositions', data.caretPositions);
            }

            if (data.pinHash) {
                this.storage.setItem('pinHash', data.pinHash);
            }

            if (data.secureNote) {
                this.storage.setItem('secureNote', data.secureNote);
            }

            console.log('📥 Data imported successfully');
            
        } catch (error) {
            console.error('❌ Failed to perform import:', error);
            throw new Error('Failed to import data to storage');
        }
    }

    /**
     * Download JSON data as file
     */
    downloadJSON(data, filename) {
        try {
            // Convert to JSON string with formatting
            const jsonString = JSON.stringify(data, null, 2);
            
            // Create blob
            const blob = new Blob([jsonString], { type: 'application/json' });
            
            // Create download link
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            
            link.href = url;
            link.download = filename;
            link.style.display = 'none';
            
            // Trigger download
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            // Clean up
            URL.revokeObjectURL(url);
            
        } catch (error) {
            console.error('❌ Failed to download JSON:', error);
            throw new Error('Failed to create download file');
        }
    }

    /**
     * Get total number of entries across all data types
     */
    getTotalEntries() {
        try {
            let total = 0;
            
            const formData = this.storage.getItem('formData', {});
            total += Object.keys(formData).length;
            
            const history = this.storage.getItem('history', []);
            total += history.length;
            
            const preferences = this.storage.getItem('preferences', {});
            total += Object.keys(preferences).length;
            
            return total;
            
        } catch (error) {
            console.error('❌ Failed to count entries:', error);
            return 0;
        }
    }

    /**
     * Create a quick backup before major operations
     */
    createQuickBackup() {
        try {
            const backupData = {
                version: '1.0.0',
                timestamp: new Date().toISOString(),
                type: 'quick-backup',
                data: {
                    formData: this.storage.getItem('formData', {}),
                    preferences: this.storage.getItem('preferences', {}),
                    history: this.storage.getItem('history', [])
                }
            };

            // Store in sessionStorage for recovery
            sessionStorage.setItem('autoremember_backup', JSON.stringify(backupData));
            
            console.log('💾 Quick backup created');
            return true;
            
        } catch (error) {
            console.error('❌ Failed to create quick backup:', error);
            return false;
        }
    }

    /**
     * Restore from quick backup
     */
    restoreQuickBackup() {
        try {
            const backupData = sessionStorage.getItem('autoremember_backup');
            
            if (!backupData) {
                throw new Error('No quick backup found');
            }

            const parsedData = JSON.parse(backupData);
            
            // Validate and restore
            const validation = this.validateImportData(parsedData);
            if (!validation.isValid) {
                throw new Error('Invalid backup data');
            }

            this.performImport(parsedData);
            
            this.ui.showSuccess('Quick backup restored successfully');
            return true;
            
        } catch (error) {
            console.error('❌ Failed to restore quick backup:', error);
            this.ui.showError(`Failed to restore backup: ${error.message}`);
            return false;
        }
    }

    /**
     * Export specific data type
     */
    exportSpecific(dataType) {
        try {
            let data = {};
            let filename = '';

            switch (dataType) {
                case 'formData':
                    data = this.storage.getItem('formData', {});
                    filename = `autoremember-form-data-${Date.now()}.json`;
                    break;
                case 'history':
                    data = this.storage.getItem('history', []);
                    filename = `autoremember-history-${Date.now()}.json`;
                    break;
                case 'preferences':
                    data = this.storage.getItem('preferences', {});
                    filename = `autoremember-preferences-${Date.now()}.json`;
                    break;
                default:
                    throw new Error('Unknown data type');
            }

            const exportData = {
                version: '1.0.0',
                timestamp: new Date().toISOString(),
                type: dataType,
                data: data
            };

            this.downloadJSON(exportData, filename);
            this.ui.showSuccess(`${dataType} exported successfully`);
            
        } catch (error) {
            console.error('❌ Failed to export specific data:', error);
            this.ui.showError(`Failed to export ${dataType}`);
        }
    }

    /**
     * Get export statistics
     */
    getExportStats() {
        try {
            const stats = {
                totalSize: 0,
                formDataSize: 0,
                historySize: 0,
                preferencesSize: 0,
                secureNoteSize: 0
            };

            // Calculate sizes
            const formData = JSON.stringify(this.storage.getItem('formData', {}));
            const history = JSON.stringify(this.storage.getItem('history', []));
            const preferences = JSON.stringify(this.storage.getItem('preferences', {}));
            const secureNote = this.storage.getItem('secureNote', '');

            stats.formDataSize = formData.length;
            stats.historySize = history.length;
            stats.preferencesSize = preferences.length;
            stats.secureNoteSize = secureNote.length;
            stats.totalSize = stats.formDataSize + stats.historySize + stats.preferencesSize + stats.secureNoteSize;

            return stats;
            
        } catch (error) {
            console.error('❌ Failed to calculate export stats:', error);
            return null;
        }
    }
}

