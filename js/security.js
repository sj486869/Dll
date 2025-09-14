/**
 * Security Manager - Handles PIN-protected secure notes with encryption
 * 
 * Features:
 * - PIN-based encryption using Web Crypto API (AES-GCM)
 * - Local-only PIN storage (not sent anywhere)
 * - Secure note encryption/decryption
 * - PIN validation and management
 * - Clear security warnings for users
 */

export class SecurityManager {
    constructor(storage, ui) {
        this.storage = storage;
        this.ui = ui;
        this.isUnlocked = false;
        this.currentPin = null;
        this.encryptionKey = null;
        this.secureNoteElement = null;
    }

    /**
     * Initialize security manager
     */
    async init() {
        this.cacheElements();
        this.setupEventListeners();
        await this.checkSecureNoteStatus();
        
        console.log('✅ Security Manager initialized');
    }

    /**
     * Cache DOM elements
     */
    cacheElements() {
        this.secureNoteElement = document.getElementById('secureNoteTextarea');
        this.setPinBtn = document.getElementById('setPinBtn');
        this.unlockSecureNoteBtn = document.getElementById('unlockSecureNoteBtn');
        this.lockSecureNoteBtn = document.getElementById('lockSecureNoteBtn');
    }

    /**
     * Set up event listeners
     */
    setupEventListeners() {
        // PIN management buttons
        this.setPinBtn?.addEventListener('click', () => this.showSetPinModal());
        this.unlockSecureNoteBtn?.addEventListener('click', () => this.showUnlockModal());
        this.lockSecureNoteBtn?.addEventListener('click', () => this.lockSecureNote());

        // Secure note auto-save
        this.secureNoteElement?.addEventListener('input', (e) => this.handleSecureNoteInput(e));
        this.secureNoteElement?.addEventListener('blur', () => this.saveSecureNote());

        // Listen for clear data event
        document.addEventListener('clearAllData', () => {
            this.reset();
        });
    }

    /**
     * Check if secure note exists and update UI
     */
    async checkSecureNoteStatus() {
        try {
            const hasPin = this.storage.getItem('pinHash') !== null;
            const hasSecureNote = this.storage.getItem('secureNote') !== null;
            
            if (hasPin) {
                this.setPinBtn.style.display = 'none';
                this.unlockSecureNoteBtn.style.display = 'inline-block';
                
                if (hasSecureNote) {
                    this.secureNoteElement.placeholder = 'Secure note is encrypted. Click "Unlock" to view and edit.';
                }
            } else {
                this.setPinBtn.style.display = 'inline-block';
                this.unlockSecureNoteBtn.style.display = 'none';
                this.secureNoteElement.placeholder = 'Set a PIN first to use secure notes';
            }
            
            this.lockSecureNoteBtn.style.display = 'none';
            this.secureNoteElement.disabled = true;
            
        } catch (error) {
            console.error('❌ Failed to check secure note status:', error);
        }
    }

    /**
     * Show set PIN modal
     */
    showSetPinModal() {
        this.ui.openPinModal(
            'Set PIN for Secure Notes',
            'Choose a 4-8 digit PIN to encrypt your secure notes. This PIN is stored locally only.',
            (pin) => this.setPin(pin)
        );
    }

    /**
     * Show unlock modal
     */
    showUnlockModal() {
        this.ui.openPinModal(
            'Enter PIN to Unlock',
            'Enter your PIN to decrypt and access your secure note.',
            (pin) => this.unlockSecureNote(pin)
        );
    }

    /**
     * Set a new PIN
     */
    async setPin(pin) {
        try {
            // Validate PIN
            if (!this.validatePin(pin)) {
                this.ui.showError('PIN must be 4-8 digits');
                return;
            }

            // Generate PIN hash for verification
            const pinHash = await this.hashPin(pin);
            
            // Store PIN hash
            this.storage.setItem('pinHash', pinHash);
            
            // Generate encryption key from PIN
            this.encryptionKey = await this.deriveKeyFromPin(pin);
            this.currentPin = pin;
            
            // Update UI
            await this.checkSecureNoteStatus();
            
            this.ui.showSuccess('PIN set successfully! You can now use secure notes.');
            
            console.log('🔐 PIN set successfully');
            
        } catch (error) {
            console.error('❌ Failed to set PIN:', error);
            this.ui.showError('Failed to set PIN');
        }
    }

    /**
     * Unlock secure note with PIN
     */
    async unlockSecureNote(pin) {
        try {
            // Verify PIN
            const isValid = await this.verifyPin(pin);
            
            if (!isValid) {
                this.ui.showError('Incorrect PIN');
                return;
            }

            // Generate encryption key
            this.encryptionKey = await this.deriveKeyFromPin(pin);
            this.currentPin = pin;
            this.isUnlocked = true;

            // Decrypt and load secure note
            await this.loadSecureNote();

            // Update UI
            this.secureNoteElement.disabled = false;
            this.secureNoteElement.placeholder = 'Your secure note (encrypted with PIN)';
            this.unlockSecureNoteBtn.style.display = 'none';
            this.lockSecureNoteBtn.style.display = 'inline-block';

            // Focus the textarea
            this.secureNoteElement.focus();

            this.ui.showSuccess('Secure note unlocked');
            
            console.log('🔓 Secure note unlocked');
            
        } catch (error) {
            console.error('❌ Failed to unlock secure note:', error);
            this.ui.showError('Failed to unlock secure note');
        }
    }

    /**
     * Lock secure note
     */
    async lockSecureNote() {
        try {
            // Save current content before locking
            await this.saveSecureNote();

            // Clear sensitive data
            this.isUnlocked = false;
            this.currentPin = null;
            this.encryptionKey = null;

            // Update UI
            this.secureNoteElement.value = '';
            this.secureNoteElement.disabled = true;
            this.secureNoteElement.placeholder = 'Secure note is encrypted. Click "Unlock" to view and edit.';
            this.unlockSecureNoteBtn.style.display = 'inline-block';
            this.lockSecureNoteBtn.style.display = 'none';

            this.ui.showSuccess('Secure note locked');
            
            console.log('🔒 Secure note locked');
            
        } catch (error) {
            console.error('❌ Failed to lock secure note:', error);
            this.ui.showError('Failed to lock secure note');
        }
    }

    /**
     * Handle secure note input
     */
    handleSecureNoteInput(event) {
        if (!this.isUnlocked) return;

        // Debounced save
        clearTimeout(this.saveTimeout);
        this.saveTimeout = setTimeout(() => {
            this.saveSecureNote();
        }, 1000);
    }

    /**
     * Save secure note (encrypted)
     */
    async saveSecureNote() {
        if (!this.isUnlocked || !this.encryptionKey) return;

        try {
            const content = this.secureNoteElement.value;
            
            if (content.trim() === '') {
                // Remove empty secure note
                this.storage.removeItem('secureNote');
                return;
            }

            // Encrypt content
            const encryptedData = await this.encryptText(content);
            
            // Save encrypted data
            this.storage.setItem('secureNote', encryptedData);
            
            console.log('🔐 Secure note saved (encrypted)');
            
        } catch (error) {
            console.error('❌ Failed to save secure note:', error);
            this.ui.showError('Failed to save secure note');
        }
    }

    /**
     * Load secure note (decrypt)
     */
    async loadSecureNote() {
        if (!this.isUnlocked || !this.encryptionKey) return;

        try {
            const encryptedData = this.storage.getItem('secureNote');
            
            if (!encryptedData) {
                this.secureNoteElement.value = '';
                return;
            }

            // Decrypt content
            const decryptedContent = await this.decryptText(encryptedData);
            this.secureNoteElement.value = decryptedContent;
            
            console.log('🔓 Secure note loaded (decrypted)');
            
        } catch (error) {
            console.error('❌ Failed to load secure note:', error);
            this.ui.showError('Failed to decrypt secure note. PIN may be incorrect.');
        }
    }

    /**
     * Validate PIN format
     */
    validatePin(pin) {
        return /^\d{4,8}$/.test(pin);
    }

    /**
     * Hash PIN for verification
     */
    async hashPin(pin) {
        const encoder = new TextEncoder();
        const data = encoder.encode(pin + 'autoremember_salt');
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }

    /**
     * Verify PIN against stored hash
     */
    async verifyPin(pin) {
        try {
            const storedHash = this.storage.getItem('pinHash');
            if (!storedHash) return false;

            const pinHash = await this.hashPin(pin);
            return pinHash === storedHash;
            
        } catch (error) {
            console.error('❌ Failed to verify PIN:', error);
            return false;
        }
    }

    /**
     * Derive encryption key from PIN
     */
    async deriveKeyFromPin(pin) {
        const encoder = new TextEncoder();
        const keyMaterial = await crypto.subtle.importKey(
            'raw',
            encoder.encode(pin),
            { name: 'PBKDF2' },
            false,
            ['deriveBits', 'deriveKey']
        );

        const salt = encoder.encode('autoremember_encryption_salt');
        
        return await crypto.subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt: salt,
                iterations: 100000,
                hash: 'SHA-256'
            },
            keyMaterial,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt', 'decrypt']
        );
    }

    /**
     * Encrypt text using AES-GCM
     */
    async encryptText(text) {
        if (!this.encryptionKey) {
            throw new Error('No encryption key available');
        }

        const encoder = new TextEncoder();
        const data = encoder.encode(text);
        
        // Generate random IV
        const iv = crypto.getRandomValues(new Uint8Array(12));
        
        // Encrypt
        const encryptedBuffer = await crypto.subtle.encrypt(
            { name: 'AES-GCM', iv: iv },
            this.encryptionKey,
            data
        );

        // Combine IV and encrypted data
        const encryptedArray = new Uint8Array(encryptedBuffer);
        const combined = new Uint8Array(iv.length + encryptedArray.length);
        combined.set(iv);
        combined.set(encryptedArray, iv.length);

        // Convert to base64 for storage
        return btoa(String.fromCharCode(...combined));
    }

    /**
     * Decrypt text using AES-GCM
     */
    async decryptText(encryptedData) {
        if (!this.encryptionKey) {
            throw new Error('No encryption key available');
        }

        // Convert from base64
        const combined = new Uint8Array(
            atob(encryptedData).split('').map(char => char.charCodeAt(0))
        );

        // Extract IV and encrypted data
        const iv = combined.slice(0, 12);
        const encryptedArray = combined.slice(12);

        // Decrypt
        const decryptedBuffer = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: iv },
            this.encryptionKey,
            encryptedArray
        );

        // Convert back to text
        const decoder = new TextDecoder();
        return decoder.decode(decryptedBuffer);
    }

    /**
     * Check if secure note exists
     */
    hasSecureNote() {
        return this.storage.getItem('secureNote') !== null;
    }

    /**
     * Reset security manager
     */
    reset() {
        // Clear sensitive data
        this.isUnlocked = false;
        this.currentPin = null;
        this.encryptionKey = null;
        
        // Clear timeout
        if (this.saveTimeout) {
            clearTimeout(this.saveTimeout);
        }

        // Reset UI
        if (this.secureNoteElement) {
            this.secureNoteElement.value = '';
            this.secureNoteElement.disabled = true;
            this.secureNoteElement.placeholder = 'Set a PIN first to use secure notes';
        }

        if (this.setPinBtn) this.setPinBtn.style.display = 'inline-block';
        if (this.unlockSecureNoteBtn) this.unlockSecureNoteBtn.style.display = 'none';
        if (this.lockSecureNoteBtn) this.lockSecureNoteBtn.style.display = 'none';
        
        console.log('🔄 Security manager reset');
    }

    /**
     * Export security data (encrypted)
     */
    exportSecurityData() {
        return {
            pinHash: this.storage.getItem('pinHash'),
            secureNote: this.storage.getItem('secureNote')
        };
    }

    /**
     * Import security data
     */
    importSecurityData(data) {
        try {
            if (data.pinHash) {
                this.storage.setItem('pinHash', data.pinHash);
            }
            
            if (data.secureNote) {
                this.storage.setItem('secureNote', data.secureNote);
            }
            
            // Update UI
            this.checkSecureNoteStatus();
            
            return true;
            
        } catch (error) {
            console.error('❌ Failed to import security data:', error);
            return false;
        }
    }

    /**
     * Get security information for display
     */
    getSecurityInfo() {
        return {
            hasPin: this.storage.getItem('pinHash') !== null,
            hasSecureNote: this.hasSecureNote(),
            isUnlocked: this.isUnlocked,
            encryptionMethod: 'AES-GCM 256-bit'
        };
    }
}

