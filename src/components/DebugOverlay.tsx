import { useAuth } from "../contexts/AuthContext";

export const DebugOverlay = () => {
  const { debugInfo } = useAuth();
  
  const isFirebaseDomain = window.location.hostname.includes("firebaseapp.com") || 
                          window.location.hostname.includes("web.app");
  
  if (import.meta.env.MODE === 'production' && !isFirebaseDomain) return null;

  return (
    <div style={{
      position: 'fixed',
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: 'rgba(0,0,0,0.8)',
      color: 'white',
      fontSize: '10px',
      padding: '5px',
      zIndex: 9999,
      display: 'flex',
      flexDirection: 'column',
      gap: '2px',
      fontFamily: 'monospace'
    }}>
      <div>Host: {debugInfo.host} | Emulator: {debugInfo.isEmulator ? '✅' : '❌'}</div>
      <div>UID: {debugInfo.uid || 'Deslogado'}</div>
      <div style={{ color: '#aaa', fontSize: '8px' }}>Prj: {debugInfo.config.projectId} | AuthDom: {debugInfo.config.authDomain}</div>
      <div style={{ color: '#aaa', fontSize: '8px' }}>UA: {navigator.userAgent.substring(0, 50)}...</div>
      <button 
        onClick={() => window.location.reload()}
        style={{
          backgroundColor: '#333',
          border: '1px solid #666',
          color: 'white',
          padding: '2px 5px',
          borderRadius: '3px',
          marginTop: '2px'
        }}
      >
        Forçar Refresh
      </button>
    </div>
  );
};
