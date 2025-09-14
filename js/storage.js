/**
 * Storage Manager - Handles all localStorage operations
 * 
 * Features:
 * - Centralized storage management
 * - Error handling and fallbacks
 * - Storage quota monitoring
 * - Data validation and sanitization
 */

export class StorageManager {
    constructor() {
        this.prefix = 'autoremember_';
        this.isAvailable = this.checkStorageAvailability();
        
        if (!this.isAvailable) {
            console.warn('⚠️ localStorage is not available. Data will not persist.');
        }
    }

    /**
     * Check if localStorage is available
     */
    checkStorageAvailability() {
        try {
            const test = '__storage_test__';
            localStorage.setItem(test, test);
            localStorage.removeItem(test);
            return true;
        } catch (e) {
            return false;
        }
    }

    /**
     * Get storage key with prefix
     */
    getKey(key) {
        return this.prefix + key;
    }

    /**
     * Set item in localStorage with error handling
     */
    setItem(key, value) {
        if (!this.isAvailable) {
            console.warn('Storage not available, cannot save:', key);
            return false;
        }

        try {
            const serialized = JSON.stringify(value);
            const fullKey = this.getKey(key);
            
            // Check storage quota before saving
            if (this.wouldExceedQuota(fullKey, serialized)) {
                console.warn('⚠️ Storage quota would be exceeded, cleaning up old data');
                this.cleanupOldData();
            }
            
            localStorage.setItem(fullKey, serialized);
            return true;
            
        } catch (error) {
            console.error('❌ Failed to save to localStorage:', error);
            
            // Handle quota exceeded error
            if (error.name === 'QuotaExceededError') {
                this.handleQuotaExceeded();
            }
            
            return false;
        }
    }

    /**
     * Get item from localStorage with error handling
     */
    getItem(key, defaultValue = null) {
        if (!this.isAvailable) {
            return defaultValue;
        }

        try {
            const item = localStorage.getItem(this.getKey(key));
            return item ? JSON.parse(item) : defaultValue;
            
        } catch (error) {
            console.error('❌ Failed to read from localStorage:', error);
            return defaultValue;
        }
    }

    /**
     * Remove item from localStorage
     */
    removeItem(key) {
        if (!this.isAvailable) {
            return false;
        }

        try {
            localStorage.removeItem(this.getKey(key));
            return true;
        } catch (error) {
            console.error('❌ Failed to remove from localStorage:', error);
            return false;
        }
    }

    /**
     * Clear all app data from localStorage
     */
    clearAll() {
        if (!this.isAvailable) {
            return false;
        }

        try {
            const keys = Object.keys(localStorage);
            const appKeys = keys.filter(key => key.startsWith(this.prefix));
            
            appKeys.forEach(key => {
                localStorage.removeItem(key);
            });
            
            console.log('✅ Cleared all app data from localStorage');
            return true;
            
        } catch (error) {
            console.error('❌ Failed to clear localStorage:', error);
            return false;
        }
    }

    /**
     * Get all app keys from localStorage
     */
    getAllKeys() {
        if (!this.isAvailable) {
            return [];
        }

        try {
            const keys = Object.keys(localStorage);
            return keys
                .filter(key => key.startsWith(this.prefix))
                .map(key => key.replace(this.prefix, ''));
        } catch (error) {
            console.error('❌ Failed to get keys from localStorage:', error);
            return [];
        }
    }

    /**
     * Get storage usage information
     */
    getStorageUsage() {
        if (!this.isAvailable) {
            return { used: 0, total: 0, percentage: 0 };
        }

        try {
            let used = 0;
            const keys = Object.keys(localStorage);
            
            keys.forEach(key => {
                if (key.startsWith(this.prefix)) {
                    used += localStorage.getItem(key).length;
                }
            });

            // Estimate total available storage (usually 5-10MB)
            const total = 5 * 1024 * 1024; // 5MB estimate
            const percentage = (used / total) * 100;

            return {
                used,
                total,
                percentage: Math.round(percentage * 100) / 100,
                usedFormatted: this.formatBytes(used),
                totalFormatted: this.formatBytes(total)
            };
            
        } catch (error) {
            console.error('❌ Failed to calculate storage usage:', error);
            return { used: 0, total: 0, percentage: 0 };
        }
    }

    /**
     * Check if saving data would exceed storage quota
     */
    wouldExceedQuota(key, value) {
        try {
            const currentUsage = this.getStorageUsage();
            const newDataSize = key.length + value.length;
            const estimatedNewUsage = currentUsage.used + newDataSize;
            
            // Consider quota exceeded if we'd use more than 80% of estimated storage
            return (estimatedNewUsage / currentUsage.total) > 0.8;
            
        } catch (error) {
            return false;
        }
    }

    /**
     * Handle quota exceeded error
     */
    handleQuotaExceeded() {
        console.warn('⚠️ Storage quota exceeded, attempting cleanup');
        
        try {
            // Remove oldest history entries first
            const history = this.getItem('history', []);
            if (history.length > 3) {
                const reducedHistory = history.slice(-3); // Keep only last 3
                this.setItem('history', reducedHistory);
                console.log('🧹 Reduced history entries to free space');
            }
            
            // If still having issues, clear non-essential data
            this.removeItem('exportCache');
            this.removeItem('tempData');
            
        } catch (error) {
            console.error('❌ Failed to handle quota exceeded:', error);
        }
    }

    /**
     * Clean up old data to free space
     */
    cleanupOldData() {
        try {
            const usage = this.getStorageUsage();
            
            if (usage.percentage > 70) {
                // Remove old history entries
                const history = this.getItem('history', []);
                if (history.length > 5) {
                    const cleanedHistory = history.slice(-5);
                    this.setItem('history', cleanedHistory);
                }
                
                // Remove temporary data
                this.removeItem('tempData');
                this.removeItem('cache');
                
                console.log('🧹 Cleaned up old data');
            }
            
        } catch (error) {
            console.error('❌ Failed to cleanup old data:', error);
        }
    }

    /**
     * Format bytes to human readable format
     */
    formatBytes(bytes) {
        if (bytes === 0) return '0 Bytes';
        
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    /**
     * Validate data before storage
     */
    validateData(data, schema = null) {
        try {
            // Basic validation
            if (data === null || data === undefined) {
                return false;
            }

            // Check if data can be serialized
            JSON.stringify(data);

            // Schema validation if provided
            if (schema) {
                return this.validateSchema(data, schema);
            }

            return true;
            
        } catch (error) {
            console.error('❌ Data validation failed:', error);
            return false;
        }
    }

    /**
     * Simple schema validation
     */
    validateSchema(data, schema) {
        try {
            for (const [key, type] of Object.entries(schema)) {
                if (!(key in data)) {
                    console.warn(`Missing required field: ${key}`);
                    return false;
                }
                
                if (typeof data[key] !== type) {
                    console.warn(`Invalid type for field ${key}: expected ${type}, got ${typeof data[key]}`);
                    return false;
                }
            }
            
            return true;
            
        } catch (error) {
            console.error('❌ Schema validation failed:', error);
            return false;
        }
    }

    /**
     * Export all app data
     */
    exportAllData() {
        if (!this.isAvailable) {
            return null;
        }

        try {
            const data = {};
            const keys = this.getAllKeys();
            
            keys.forEach(key => {
                data[key] = this.getItem(key);
            });
            
            return {
                version: '1.0',
                timestamp: new Date().toISOString(),
                data: data
            };
            
        } catch (error) {
            console.error('❌ Failed to export data:', error);
            return null;
        }
    }

    /**
     * Import data from export
     */
    importData(importData) {
        if (!this.isAvailable) {
            return false;
        }

        try {
            // Validate import data structure
            if (!importData || !importData.data) {
                throw new Error('Invalid import data structure');
            }

            // Clear existing data
            this.clearAll();

            // Import new data
            for (const [key, value] of Object.entries(importData.data)) {
                this.setItem(key, value);
            }

            console.log('✅ Data imported successfully');
            return true;
            
        } catch (error) {
            console.error('❌ Failed to import data:', error);
            return false;
        }
    }
}

