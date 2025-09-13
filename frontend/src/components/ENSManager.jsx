import React, { useState, useEffect } from 'react';
import { useWallet } from '../wallet/WalletContext.jsx';
import ensService from '../services/ensService'; // Ensure this is imported

export default function ENSManager() {
  const { account, ensName, ensLoading, refreshEnsNames } = useWallet();
  const [customEnsName, setCustomEnsName] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null); // New: For validation errors

  // Load saved ENS name from localStorage
  useEffect(() => {
    if (account) {
      const savedEnsName = localStorage.getItem(`ens_name_${account.toLowerCase()}`);
      if (savedEnsName) {
        setCustomEnsName(savedEnsName);
      }
    }
  }, [account]);

  const handleSave = async () => {
    if (!customEnsName.trim()) {
      setError('Please enter an ENS name');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      if (!isValidEnsName(customEnsName)) {
        setError('Please enter a valid ENS name (e.g., "myname.eth" or "myname.box")');
        return;
      }

      // Check if registered
      const isRegistered = await ensService.isEnsNameRegistered(customEnsName);
      if (!isRegistered) {
        setError('This ENS name is not registered on-chain.');
        return;
      }
      
      // Verify ownership
      const isOwned = await ensService.verifyEnsOwnership(customEnsName, account);
      if (!isOwned) {
        setError('You do not own this ENS name.');
        return;
      }

      if (account) {
        localStorage.setItem(`ens_name_${account.toLowerCase()}`, customEnsName);
        setSaved(true);
        setIsEditing(false);
        await refreshEnsNames();
        setTimeout(() => {
          window.location.reload();
        }, 1000);
        setTimeout(() => setSaved(false), 3000);
      }
    } catch (error) {
      console.error('Failed to save ENS name:', error);
      setError('Failed to save ENS name');
    } finally {
      setLoading(false);
    }
  };

  // Auto-save with debounce
  useEffect(() => {
    if (!isEditing || !customEnsName.trim() || !account) return;
    
    const timeoutId = setTimeout(async () => {
      if (isValidEnsName(customEnsName)) {
        try {
          const isRegistered = await ensService.isEnsNameRegistered(customEnsName);
          if (!isRegistered) {
            setError('This ENS name is not registered on-chain.');
            return;
          }
          const isOwned = await ensService.verifyEnsOwnership(customEnsName, account);
          if (!isOwned) {
            setError('You do not own this ENS name.');
            return;
          }
          localStorage.setItem(`ens_name_${account.toLowerCase()}`, customEnsName);
          await refreshEnsNames();
          setError(null);
        } catch (error) {
          console.warn('Auto-save failed:', error);
          setError('Failed to validate ENS name');
        }
      }
    }, 1000);

    return () => clearTimeout(timeoutId);
  }, [customEnsName, isEditing, account, refreshEnsNames]);

  const handleCancel = () => {
    if (account) {
      const savedEnsName = localStorage.getItem(`ens_name_${account.toLowerCase()}`);
      setCustomEnsName(savedEnsName || '');
    }
    setIsEditing(false);
    setError(null);
  };

  const handleEdit = () => {
    setIsEditing(true);
    setError(null);
  };

  const isValidEnsName = (name) => {
    const ensRegex = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.(eth|box)$/i;
    return ensRegex.test(name);
  };

  const getDisplayName = () => {
    if (customEnsName) return customEnsName;
    if (ensName) return ensName;
    return account ? `${account.slice(0, 6)}...${account.slice(-4)}` : 'Unknown';
  };

  if (!account) {
    return (
      <div className="ens-manager">
        <p>Please connect your wallet to manage ENS names</p>
      </div>
    );
  }

  return (
    <div className="ens-manager">
      <h3>ENS Name Management</h3>
      
      <div className="ens-display">
        <div className="current-ens">
          <strong>Current Display Name:</strong>
          <div className="ens-name-display">
            {getDisplayName()}
            {ensLoading && <span className="ens-loading">⏳</span>}
          </div>
        </div>
        
        <div className="ens-sources">
          <div className="ens-source">
            <span className="source-label">Auto-resolved:</span>
            <span className="source-value">{ensName || 'Not found'}</span>
          </div>
          <div className="ens-source">
            <span className="source-label">Custom:</span>
            <span className="source-value">{customEnsName || 'Not set'}</span>
          </div>
          <div className="ens-source">
            <span className="source-label">In LocalStorage:</span>
            <span className="source-value">{ensService.isEnsNameInLocalStorage(customEnsName) ? 'Yes' : 'No'}</span>
          </div>
        </div>
      </div>

      {!isEditing ? (
        <div className="ens-actions">
          <button onClick={handleEdit} className="edit-button">
            {customEnsName ? 'Edit ENS Name' : 'Set Custom ENS Name'}
          </button>
          {customEnsName && (
            <button 
              onClick={async () => {
                localStorage.removeItem(`ens_name_${account.toLowerCase()}`);
                setCustomEnsName('');
                setSaved(true);
                await refreshEnsNames();
                setTimeout(() => setSaved(false), 3000);
              }}
              className="clear-button"
            >
              Clear Custom Name
            </button>
          )}
        </div>
      ) : (
        <div className="ens-edit-form">
          <div className="form-group">
            <label>Custom ENS Name</label>
            <input
              type="text"
              value={customEnsName}
              onChange={(e) => setCustomEnsName(e.target.value)}
              placeholder="Enter your ENS name (e.g., myname.eth or myname.box)"
              className="ens-input"
            />
            <small className="form-help">
              Enter your ENS name to display it instead of your address throughout the app
            </small>
            {error && (
              <div className="error-message" style={{ color: 'red', marginTop: '8px' }}>
                {error}
              </div>
            )}
          </div>
          
          <div className="form-actions">
            <button 
              onClick={handleSave} 
              disabled={loading || !customEnsName.trim()}
              className="save-button"
            >
              {loading ? 'Saving...' : 'Save ENS Name'}
            </button>
            <button 
              onClick={handleCancel}
              className="cancel-button"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {saved && (
        <div className="success-message">
          ✅ ENS name saved successfully!
        </div>
      )}

      <div className="ens-info">
        <h4>How it works:</h4>
        <ul>
          <li><strong>Auto-resolved:</strong> Automatically detected from the blockchain</li>
          <li><strong>Custom:</strong> Manually set by you for display purposes</li>
          <li><strong>Priority:</strong> Custom name takes precedence over auto-resolved</li>
          <li><strong>Scope:</strong> This name will be used throughout the entire app</li>
        </ul>
      </div>
    </div>
  );
}