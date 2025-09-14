/**
 * Form Manager - Handles auto-saving form data and caret position restoration
 * 
 * Features:
 * - Debounced auto-save for all form inputs
 * - Caret position restoration for textareas
 * - Change detection and dirty state tracking
 * - Manual save functionality
 * - Form data validation
 */

export class FormManager {
    constructor(storage, ui) {
        this.storage = storage;
        this.ui = ui;
        this.formElements = new Map();
        this.debounceTimers = new Map();
        this.lastSaveTime = null;
        this.isDirty = false;
        this.caretPositions = new Map();
    }

    /**
     * Initialize form manager
     */
    async init() {
        this.cacheFormElements();
        this.setupEventListeners();
        await this.loadFormData();
        
        console.log('✅ Form Manager initialized');
    }

    /**
     * Cache all form elements
     */
    cacheFormElements() {
        const inputs = document.querySelectorAll('input[name], textarea[name], select[name]');
        
        inputs.forEach(element => {
            this.formElements.set(element.name, element);
        });
        
        console.log(`📝 Cached ${this.formElements.size} form elements`);
    }

    /**
     * Set up event listeners for form elements
     */
    setupEventListeners() {
        this.formElements.forEach((element, name) => {
            // Input events for real-time saving
            element.addEventListener('input', (e) => this.handleInput(e));
            element.addEventListener('change', (e) => this.handleChange(e));
            
            // Caret position tracking for textareas
            if (element.tagName === 'TEXTAREA') {
                element.addEventListener('selectionchange', (e) => this.handleSelectionChange(e));
                element.addEventListener('keyup', (e) => this.handleSelectionChange(e));
                element.addEventListener('mouseup', (e) => this.handleSelectionChange(e));
            }
            
            // Focus events
            element.addEventListener('focus', (e) => this.handleFocus(e));
            element.addEventListener('blur', (e) => this.handleBlur(e));
        });

        // Listen for debounce delay changes
        document.addEventListener('debounceDelayChanged', (e) => {
            this.debounceDelay = e.detail.delay;
        });

        // Listen for clear data event
        document.addEventListener('clearAllData', () => {
            this.reset();
        });
    }

    /**
     * Handle input events
     */
    handleInput(event) {
        const element = event.target;
        const name = element.name;
        
        if (!name) return;
        
        this.markDirty();
        this.ui.showSaveStatus('saving');
        
        // Debounced save
        this.debouncedSave(name, element.value);
    }

    /**
     * Handle change events
     */
    handleChange(event) {
        const element = event.target;
        const name = element.name;
        
        if (!name) return;
        
        this.markDirty();
        
        // Immediate save for select elements and checkboxes
        if (element.tagName === 'SELECT' || element.type === 'checkbox' || element.type === 'radio') {
            this.saveField(name, this.getFieldValue(element));
        }
    }

    /**
     * Handle selection/caret position changes
     */
    handleSelectionChange(event) {
        const element = event.target;
        const name = element.name;
        
        if (!name || element.tagName !== 'TEXTAREA') return;
        
        // Store caret position
        this.caretPositions.set(name, {
            start: element.selectionStart,
            end: element.selectionEnd,
            direction: element.selectionDirection
        });
        
        // Debounced save of caret position
        this.debouncedSaveCaretPosition(name);
    }

    /**
     * Handle focus events
     */
    handleFocus(event) {
        const element = event.target;
        const name = element.name;
        
        if (!name) return;
        
        // Restore caret position for textareas
        if (element.tagName === 'TEXTAREA') {
            this.restoreCaretPosition(element, name);
        }
    }

    /**
     * Handle blur events
     */
    handleBlur(event) {
        const element = event.target;
        const name = element.name;
        
        if (!name) return;
        
        // Force save on blur
        this.saveField(name, this.getFieldValue(element));
        
        // Save caret position for textareas
        if (element.tagName === 'TEXTAREA') {
            this.saveCaretPosition(name);
        }
    }

    /**
     * Get field value based on element type
     */
    getFieldValue(element) {
        switch (element.type) {
            case 'checkbox':
                return element.checked;
            case 'radio':
                return element.checked ? element.value : null;
            case 'number':
                return element.valueAsNumber || 0;
            default:
                return element.value;
        }
    }

    /**
     * Set field value based on element type
     */
    setFieldValue(element, value) {
        switch (element.type) {
            case 'checkbox':
                element.checked = Boolean(value);
                break;
            case 'radio':
                element.checked = element.value === value;
                break;
            case 'number':
                element.value = value || '';
                break;
            default:
                element.value = value || '';
        }
    }

    /**
     * Debounced save for a specific field
     */
    debouncedSave(name, value) {
        // Clear existing timer
        if (this.debounceTimers.has(name)) {
            clearTimeout(this.debounceTimers.get(name));
        }
        
        // Set new timer
        const timer = setTimeout(() => {
            this.saveField(name, value);
            this.debounceTimers.delete(name);
        }, this.ui.getDebounceDelay());
        
        this.debounceTimers.set(name, timer);
    }

    /**
     * Debounced save for caret position
     */
    debouncedSaveCaretPosition(name) {
        const timerKey = `caret_${name}`;
        
        // Clear existing timer
        if (this.debounceTimers.has(timerKey)) {
            clearTimeout(this.debounceTimers.get(timerKey));
        }
        
        // Set new timer
        const timer = setTimeout(() => {
            this.saveCaretPosition(name);
            this.debounceTimers.delete(timerKey);
        }, 1000); // Longer delay for caret position
        
        this.debounceTimers.set(timerKey, timer);
    }

    /**
     * Save a single field
     */
    saveField(name, value) {
        try {
            const formData = this.storage.getItem('formData', {});
            formData[name] = value;
            formData._lastModified = new Date().toISOString();
            
            if (this.storage.setItem('formData', formData)) {
                this.lastSaveTime = new Date();
                this.markClean();
                this.ui.showSaveStatus('saved');
                
                // Trigger history save
                this.triggerHistorySave();
                
                console.log(`💾 Saved field: ${name}`);
            } else {
                this.ui.showSaveStatus('error', 'Save failed');
            }
            
        } catch (error) {
            console.error('❌ Failed to save field:', error);
            this.ui.showSaveStatus('error', 'Save failed');
        }
    }

    /**
     * Save caret position
     */
    saveCaretPosition(name) {
        try {
            const position = this.caretPositions.get(name);
            if (!position) return;
            
            const caretData = this.storage.getItem('caretPositions', {});
            caretData[name] = position;
            
            this.storage.setItem('caretPositions', caretData);
            
        } catch (error) {
            console.error('❌ Failed to save caret position:', error);
        }
    }

    /**
     * Restore caret position
     */
    restoreCaretPosition(element, name) {
        try {
            const caretData = this.storage.getItem('caretPositions', {});
            const position = caretData[name];
            
            if (position && element.value.length >= position.start) {
                // Restore selection after a short delay to ensure element is ready
                setTimeout(() => {
                    element.setSelectionRange(
                        position.start,
                        position.end,
                        position.direction
                    );
                }, 10);
            }
            
        } catch (error) {
            console.error('❌ Failed to restore caret position:', error);
        }
    }

    /**
     * Force save all form data
     */
    forceSave() {
        try {
            // Clear all debounce timers
            this.debounceTimers.forEach(timer => clearTimeout(timer));
            this.debounceTimers.clear();
            
            // Save all current form data
            const formData = {};
            
            this.formElements.forEach((element, name) => {
                formData[name] = this.getFieldValue(element);
            });
            
            formData._lastModified = new Date().toISOString();
            
            if (this.storage.setItem('formData', formData)) {
                this.lastSaveTime = new Date();
                this.markClean();
                this.ui.showSaveStatus('saved', 'Force saved');
                
                // Save all caret positions
                this.caretPositions.forEach((position, name) => {
                    this.saveCaretPosition(name);
                });
                
                // Trigger history save
                this.triggerHistorySave();
                
                console.log('💾 Force saved all form data');
                return true;
            }
            
        } catch (error) {
            console.error('❌ Failed to force save:', error);
            this.ui.showSaveStatus('error', 'Force save failed');
            return false;
        }
    }

    /**
     * Load form data from storage
     */
    async loadFormData() {
        try {
            const formData = this.storage.getItem('formData', {});
            const caretData = this.storage.getItem('caretPositions', {});
            
            // Restore form values
            this.formElements.forEach((element, name) => {
                if (formData.hasOwnProperty(name)) {
                    this.setFieldValue(element, formData[name]);
                }
            });
            
            // Store caret positions for later restoration
            Object.entries(caretData).forEach(([name, position]) => {
                this.caretPositions.set(name, position);
            });
            
            // Update last save time
            if (formData._lastModified) {
                this.lastSaveTime = new Date(formData._lastModified);
            }
            
            this.markClean();
            console.log('✅ Form data loaded');
            
        } catch (error) {
            console.error('❌ Failed to load form data:', error);
            this.ui.showError('Failed to load saved form data');
        }
    }

    /**
     * Trigger history save
     */
    triggerHistorySave() {
        // Dispatch event for history manager
        document.dispatchEvent(new CustomEvent('formDataChanged', {
            detail: {
                timestamp: new Date().toISOString(),
                data: this.getCurrentFormData()
            }
        }));
    }

    /**
     * Get current form data
     */
    getCurrentFormData() {
        const data = {};
        
        this.formElements.forEach((element, name) => {
            data[name] = this.getFieldValue(element);
        });
        
        return data;
    }

    /**
     * Mark form as dirty (has unsaved changes)
     */
    markDirty() {
        this.isDirty = true;
    }

    /**
     * Mark form as clean (no unsaved changes)
     */
    markClean() {
        this.isDirty = false;
    }

    /**
     * Check if form has unsaved changes
     */
    hasUnsavedChanges() {
        return this.isDirty;
    }

    /**
     * Get last save time
     */
    getLastSaveTime() {
        return this.lastSaveTime;
    }

    /**
     * Validate form data
     */
    validateFormData(data = null) {
        const formData = data || this.getCurrentFormData();
        const errors = [];
        
        // Email validation
        if (formData.email && !this.isValidEmail(formData.email)) {
            errors.push('Invalid email format');
        }
        
        // Name validation
        if (formData.name && formData.name.length > 100) {
            errors.push('Name is too long (max 100 characters)');
        }
        
        // Notes validation
        if (formData.notes && formData.notes.length > 10000) {
            errors.push('Notes are too long (max 10,000 characters)');
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    }

    /**
     * Validate email format
     */
    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    /**
     * Reset form manager
     */
    reset() {
        // Clear all timers
        this.debounceTimers.forEach(timer => clearTimeout(timer));
        this.debounceTimers.clear();
        
        // Clear form data
        this.formElements.forEach((element) => {
            this.setFieldValue(element, '');
        });
        
        // Clear caret positions
        this.caretPositions.clear();
        
        // Reset state
        this.isDirty = false;
        this.lastSaveTime = null;
        
        this.ui.showSaveStatus('ready');
        
        console.log('🔄 Form manager reset');
    }

    /**
     * Export form data
     */
    exportFormData() {
        return {
            formData: this.storage.getItem('formData', {}),
            caretPositions: this.storage.getItem('caretPositions', {}),
            lastSaveTime: this.lastSaveTime?.toISOString()
        };
    }

    /**
     * Import form data
     */
    importFormData(data) {
        try {
            if (data.formData) {
                this.storage.setItem('formData', data.formData);
            }
            
            if (data.caretPositions) {
                this.storage.setItem('caretPositions', data.caretPositions);
            }
            
            if (data.lastSaveTime) {
                this.lastSaveTime = new Date(data.lastSaveTime);
            }
            
            // Reload form data
            this.loadFormData();
            
            return true;
            
        } catch (error) {
            console.error('❌ Failed to import form data:', error);
            return false;
        }
    }
}

