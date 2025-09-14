/**
 * History Manager - Handles versioned saves and history management
 * 
 * Features:
 * - Keep last 5 snapshots with timestamps
 * - View and restore any snapshot
 * - Automatic cleanup of old entries
 * - History preview and metadata
 */

export class HistoryManager {
    constructor(storage, ui) {
        this.storage = storage;
        this.ui = ui;
        this.maxHistoryEntries = 5;
        this.historyList = document.getElementById('historyList');
    }

    /**
     * Initialize history manager
     */
    async init() {
        this.setupEventListeners();
        await this.loadHistory();
        
        console.log('✅ History Manager initialized');
    }

    /**
     * Set up event listeners
     */
    setupEventListeners() {
        // Listen for form data changes
        document.addEventListener('formDataChanged', (e) => {
            this.addHistoryEntry(e.detail.data, e.detail.timestamp);
        });

        // Listen for clear data event
        document.addEventListener('clearAllData', () => {
            this.reset();
        });
    }

    /**
     * Add a new history entry
     */
    addHistoryEntry(formData, timestamp = null) {
        try {
            const history = this.storage.getItem('history', []);
            
            // Create new entry
            const entry = {
                id: this.generateId(),
                timestamp: timestamp || new Date().toISOString(),
                data: { ...formData },
                preview: this.generatePreview(formData),
                checksum: this.generateChecksum(formData)
            };

            // Check if data has actually changed
            if (history.length > 0) {
                const lastEntry = history[history.length - 1];
                if (lastEntry.checksum === entry.checksum) {
                    console.log('📝 No changes detected, skipping history entry');
                    return;
                }
            }

            // Add new entry
            history.push(entry);

            // Keep only the last N entries
            if (history.length > this.maxHistoryEntries) {
                history.splice(0, history.length - this.maxHistoryEntries);
            }

            // Save updated history
            this.storage.setItem('history', history);
            
            // Update UI
            this.renderHistory();
            
            console.log('📚 Added history entry:', entry.id);
            
        } catch (error) {
            console.error('❌ Failed to add history entry:', error);
        }
    }

    /**
     * Load history from storage
     */
    async loadHistory() {
        try {
            const history = this.storage.getItem('history', []);
            this.renderHistory(history);
            
            console.log(`📚 Loaded ${history.length} history entries`);
            
        } catch (error) {
            console.error('❌ Failed to load history:', error);
        }
    }

    /**
     * Render history in the UI
     */
    renderHistory(history = null) {
        if (!this.historyList) return;

        const historyData = history || this.storage.getItem('history', []);
        
        if (historyData.length === 0) {
            this.historyList.innerHTML = '<p class="text-muted">No history entries yet. Start typing to create your first snapshot!</p>';
            return;
        }

        // Sort by timestamp (newest first)
        const sortedHistory = [...historyData].sort((a, b) => 
            new Date(b.timestamp) - new Date(a.timestamp)
        );

        const historyHTML = sortedHistory.map((entry, index) => {
            const date = new Date(entry.timestamp);
            const isLatest = index === 0;
            
            return `
                <div class="history-item" data-entry-id="${entry.id}">
                    <div class="history-info">
                        <div class="history-timestamp">
                            ${isLatest ? '🟢 ' : ''}${this.formatDate(date)}
                            ${isLatest ? ' (Latest)' : ''}
                        </div>
                        <div class="history-preview">${entry.preview}</div>
                    </div>
                    <div class="history-actions">
                        <button class="btn btn-sm btn-secondary" onclick="window.autoRememberApp.history.viewEntry('${entry.id}')">
                            👁️ View
                        </button>
                        ${!isLatest ? `
                            <button class="btn btn-sm btn-primary" onclick="window.autoRememberApp.history.restoreEntry('${entry.id}')">
                                🔄 Restore
                            </button>
                        ` : ''}
                        <button class="btn btn-sm btn-danger" onclick="window.autoRememberApp.history.deleteEntry('${entry.id}')">
                            🗑️ Delete
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        this.historyList.innerHTML = historyHTML;
    }

    /**
     * View a history entry
     */
    viewEntry(entryId) {
        try {
            const history = this.storage.getItem('history', []);
            const entry = history.find(e => e.id === entryId);
            
            if (!entry) {
                this.ui.showError('History entry not found');
                return;
            }

            // Create a modal to show the entry details
            this.showEntryModal(entry);
            
        } catch (error) {
            console.error('❌ Failed to view history entry:', error);
            this.ui.showError('Failed to view history entry');
        }
    }

    /**
     * Restore a history entry
     */
    restoreEntry(entryId) {
        try {
            const history = this.storage.getItem('history', []);
            const entry = history.find(e => e.id === entryId);
            
            if (!entry) {
                this.ui.showError('History entry not found');
                return;
            }

            const confirmed = confirm(
                `Are you sure you want to restore the snapshot from ${this.formatDate(new Date(entry.timestamp))}?\n\n` +
                `This will replace your current form data with:\n${entry.preview}\n\n` +
                'Your current data will be saved as a new history entry before restoring.'
            );

            if (!confirmed) return;

            // Save current state before restoring
            const currentData = this.getCurrentFormData();
            this.addHistoryEntry(currentData, new Date().toISOString());

            // Restore the selected entry
            this.storage.setItem('formData', {
                ...entry.data,
                _lastModified: new Date().toISOString()
            });

            // Trigger form reload
            document.dispatchEvent(new CustomEvent('historyRestored', {
                detail: { entryId, data: entry.data }
            }));

            this.ui.showSuccess(`Restored snapshot from ${this.formatDate(new Date(entry.timestamp))}`);
            
            // Reload the page to ensure all data is properly restored
            setTimeout(() => {
                window.location.reload();
            }, 1000);
            
        } catch (error) {
            console.error('❌ Failed to restore history entry:', error);
            this.ui.showError('Failed to restore history entry');
        }
    }

    /**
     * Delete a history entry
     */
    deleteEntry(entryId) {
        try {
            const history = this.storage.getItem('history', []);
            const entryIndex = history.findIndex(e => e.id === entryId);
            
            if (entryIndex === -1) {
                this.ui.showError('History entry not found');
                return;
            }

            const entry = history[entryIndex];
            const confirmed = confirm(
                `Are you sure you want to delete the snapshot from ${this.formatDate(new Date(entry.timestamp))}?\n\n` +
                'This action cannot be undone.'
            );

            if (!confirmed) return;

            // Remove the entry
            history.splice(entryIndex, 1);
            
            // Save updated history
            this.storage.setItem('history', history);
            
            // Update UI
            this.renderHistory();
            
            this.ui.showSuccess('History entry deleted');
            
        } catch (error) {
            console.error('❌ Failed to delete history entry:', error);
            this.ui.showError('Failed to delete history entry');
        }
    }

    /**
     * Show entry details in a modal
     */
    showEntryModal(entry) {
        // Create modal HTML
        const modalHTML = `
            <div class="modal" id="historyEntryModal" style="display: flex;">
                <div class="modal-content">
                    <div class="modal-header">
                        <h3>History Entry - ${this.formatDate(new Date(entry.timestamp))}</h3>
                        <button class="modal-close" onclick="document.getElementById('historyEntryModal').remove()">&times;</button>
                    </div>
                    <div class="modal-body">
                        <div class="setting-group">
                            <label>Timestamp:</label>
                            <input type="text" value="${entry.timestamp}" readonly>
                        </div>
                        <div class="setting-group">
                            <label>Name:</label>
                            <input type="text" value="${entry.data.name || ''}" readonly>
                        </div>
                        <div class="setting-group">
                            <label>Email:</label>
                            <input type="text" value="${entry.data.email || ''}" readonly>
                        </div>
                        <div class="setting-group">
                            <label>Notes:</label>
                            <textarea rows="8" readonly>${entry.data.notes || ''}</textarea>
                        </div>
                        <div class="modal-actions">
                            <button class="btn btn-primary" onclick="window.autoRememberApp.history.restoreEntry('${entry.id}'); document.getElementById('historyEntryModal').remove();">
                                🔄 Restore This Version
                            </button>
                            <button class="btn btn-secondary" onclick="document.getElementById('historyEntryModal').remove()">
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Remove existing modal if any
        const existingModal = document.getElementById('historyEntryModal');
        if (existingModal) {
            existingModal.remove();
        }

        // Add new modal
        document.body.insertAdjacentHTML('beforeend', modalHTML);

        // Handle backdrop click
        const modal = document.getElementById('historyEntryModal');
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }

    /**
     * Generate a unique ID for history entries
     */
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    /**
     * Generate a preview of the form data
     */
    generatePreview(data) {
        const parts = [];
        
        if (data.name) {
            parts.push(`Name: ${data.name.substring(0, 20)}${data.name.length > 20 ? '...' : ''}`);
        }
        
        if (data.email) {
            parts.push(`Email: ${data.email.substring(0, 30)}${data.email.length > 30 ? '...' : ''}`);
        }
        
        if (data.notes) {
            const notesPreview = data.notes.replace(/\n/g, ' ').substring(0, 50);
            parts.push(`Notes: ${notesPreview}${data.notes.length > 50 ? '...' : ''}`);
        }
        
        return parts.length > 0 ? parts.join(' | ') : 'Empty form';
    }

    /**
     * Generate a checksum for the data to detect changes
     */
    generateChecksum(data) {
        const str = JSON.stringify(data, Object.keys(data).sort());
        let hash = 0;
        
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        
        return hash.toString();
    }

    /**
     * Format date for display
     */
    formatDate(date) {
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) {
            return 'Just now';
        } else if (diffMins < 60) {
            return `${diffMins} minute${diffMins !== 1 ? 's' : ''} ago`;
        } else if (diffHours < 24) {
            return `${diffHours} hour${diffHours !== 1 ? 's' : ''} ago`;
        } else if (diffDays < 7) {
            return `${diffDays} day${diffDays !== 1 ? 's' : ''} ago`;
        } else {
            return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { 
                hour: '2-digit', 
                minute: '2-digit' 
            });
        }
    }

    /**
     * Get current form data
     */
    getCurrentFormData() {
        const formData = {};
        const inputs = document.querySelectorAll('input[name], textarea[name], select[name]');
        
        inputs.forEach(element => {
            if (element.type === 'checkbox') {
                formData[element.name] = element.checked;
            } else if (element.type === 'radio') {
                if (element.checked) {
                    formData[element.name] = element.value;
                }
            } else {
                formData[element.name] = element.value;
            }
        });
        
        return formData;
    }

    /**
     * Get history count
     */
    getHistoryCount() {
        const history = this.storage.getItem('history', []);
        return history.length;
    }

    /**
     * Reset history manager
     */
    reset() {
        if (this.historyList) {
            this.historyList.innerHTML = '<p class="text-muted">No history entries yet. Start typing to create your first snapshot!</p>';
        }
        
        console.log('🔄 History manager reset');
    }

    /**
     * Export history data
     */
    exportHistory() {
        return this.storage.getItem('history', []);
    }

    /**
     * Import history data
     */
    importHistory(historyData) {
        try {
            if (Array.isArray(historyData)) {
                // Validate each entry
                const validEntries = historyData.filter(entry => 
                    entry.id && entry.timestamp && entry.data
                );
                
                // Keep only the last N entries
                const limitedEntries = validEntries.slice(-this.maxHistoryEntries);
                
                this.storage.setItem('history', limitedEntries);
                this.renderHistory();
                
                return true;
            }
            
            return false;
            
        } catch (error) {
            console.error('❌ Failed to import history:', error);
            return false;
        }
    }
}

