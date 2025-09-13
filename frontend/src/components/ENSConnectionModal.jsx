import React, { useState, useEffect } from 'react';
import ensService from '../services/ensService'; // Ensure this is imported

export default function ENSConnectionModal({ 
  isOpen, 
  onClose, 
  onProceed, 
  account 
}) {
  const [ensName, setEnsName] = useState('');
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null); // New: For validation errors

  // Load existing ENS name if available
  useEffect(() => {
    if (account && isOpen) {
      const savedEnsName = localStorage.getItem(`ens_name_${account.toLowerCase()}`);
      if (savedEnsName) {
        setEnsName(savedEnsName);
      }
    }
  }, [account, isOpen]);

  // Auto-save with debounce and validation
  useEffect(() => {
    if (!isOpen || !ensName.trim() || !account) return;
    
    const timeoutId = setTimeout(async () => {
      if (isValidEnsName(ensName)) {
        try {
          // Check if registered
          const isRegistered = await ensService.isEnsNameRegistered(ensName);
          if (!isRegistered) {
            setError('This ENS name is not registered on-chain.');
            return;
          }
          // Verify ownership
          const isOwned = await ensService.verifyEnsOwnership(ensName, account);
          if (!isOwned) {
            setError('You do not own this ENS name.');
            return;
          }
          localStorage.setItem(`ens_name_${account.toLowerCase()}`, ensName);
          setError(null);
        } catch (error) {
          console.warn('Auto-save validation failed:', error);
          setError('Failed to validate ENS name.');
        }
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [ensName, isOpen, account]);

  const isValidEnsName = (name) => {
    const ensRegex = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.(eth|box)$/i;
    return ensRegex.test(name);
  };

  const handleProceed = async () => {
    if (!account) return;

    setLoading(true);
    setError(null);
    try {
      if (ensName.trim()) {
        if (!isValidEnsName(ensName)) {
          setError('Please enter a valid ENS name (e.g., "myname.eth" or "myname.box")');
          return;
        }
        
        // Check if registered
        const isRegistered = await ensService.isEnsNameRegistered(ensName.trim());
        if (!isRegistered) {
          setError('This ENS name is not registered on-chain.');
          return;
        }
        
        // Verify ownership
        const isOwned = await ensService.verifyEnsOwnership(ensName.trim(), account);
        if (!isOwned) {
          setError('You do not own this ENS name (it resolves to a different address).');
          return;
        }
        
        localStorage.setItem(`ens_name_${account.toLowerCase()}`, ensName.trim());
        setSaved(true);
        
        setTimeout(() => {
          setSaved(false);
          onProceed();
        }, 1000);
      } else {
        onProceed();
      }
    } catch (error) {
      console.error('Failed to save ENS name:', error);
      setError('Failed to save ENS name');
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = () => {
    setError(null);
    onProceed();
  };

  if (!isOpen) return null;

  return (
    <div className="ens-modal-overlay">
      <div className="ens-modal">
        <div className="ens-modal-header">
          <h2>🌐 Set Your Display Name</h2>
          <p>Choose how you'd like to be identified throughout the platform</p>
        </div>

        <div className="ens-modal-content">
          <div className="wallet-info">
            <div className="wallet-address">
              <strong>Connected Wallet:</strong>
              <span className="address">{account}</span>
            </div>
          </div>

          <div className="ens-input-section">
            <label htmlFor="ens-input">ENS Name (Optional)</label>
            <input
              id="ens-input"
              type="text"
              value={ensName}
              onChange={(e) => setEnsName(e.target.value)}
              placeholder="Enter your ENS name (e.g., myname.eth)"
              className="ens-input"
              autoFocus
            />
            <small className="input-help">
              This will be your display name throughout the app. You can change it later in your account settings.
            </small>
            {error && (
              <div className="error-message" style={{ color: 'red', marginTop: '8px' }}>
                {error}
              </div>
            )}
          </div>

          <div className="ens-preview">
            <h4>Live Preview:</h4>
            <div className="preview-display">
              {ensName.trim() ? (
                <span className="ens-name">
                  {ensName}
                  {!isValidEnsName(ensName) && ensName.trim() && (
                    <span className="validation-warning"> (Invalid format)</span>
                  )}
                </span>
              ) : (
                <span className="address-fallback">
                  {account ? `${account.slice(0, 6)}...${account.slice(-4)}` : 'Unknown'}
                </span>
              )}
            </div>
            <div className="preview-note">
              {ensName.trim() && isValidEnsName(ensName) ? (
                <span className="valid-ens">✅ Valid ENS name format</span>
              ) : ensName.trim() ? (
                <span className="invalid-ens">⚠️ Invalid format (e.g., "myname.eth" or "myname.box")</span>
              ) : (
                <span className="no-ens">ℹ️ Will show truncated address</span>
              )}
            </div>
          </div>

          {saved && (
            <div className="success-message">
              ✅ ENS name saved successfully!
            </div>
          )}
        </div>

        <div className="ens-modal-actions">
          <button 
            onClick={handleSkip}
            className="skip-button"
            disabled={loading}
          >
            Skip for Now
          </button>
          <button 
            onClick={handleProceed}
            className="proceed-button"
            disabled={loading}
          >
            {loading ? 'Saving...' : 'Continue'}
          </button>
        </div>
      </div>
    </div>
  );
}