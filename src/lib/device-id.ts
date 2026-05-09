/**
 * Utility to generate and persist a stable device identifier
 */
export const getDeviceId = (): string => {
  if (typeof window === 'undefined') return 'server-side';

  const STORAGE_KEY = 'tcf_tef_device_id';
  let deviceId = localStorage.getItem(STORAGE_KEY);

  if (!deviceId) {
    // Generate a simple unique ID without external dependencies
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 10);
    const entropy = (window.navigator.userAgent + window.screen.width + window.screen.height).length.toString(36);
    
    deviceId = `dev_${timestamp}_${random}_${entropy}`;
    localStorage.setItem(STORAGE_KEY, deviceId);
  }

  return deviceId;
};
