import { useCallback, useEffect, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { getAuthToken, getLicense, setAuthToken } from '../services/api';
import { expiryMessage, LICENSE_EVENT } from '../utils/license';
import LicenseActivationDialog from './LicenseActivationDialog';
import LicenseForm from './LicenseForm';

const CHECK_EVERY = 5 * 60 * 1000;
const WARNED = ['WARNING', 'URGENT', 'CRITICAL'];

// A partir de 2 meses: uma vez por dia. No último mês: a cada login.
const seenKey = (license) => (license.state === 'WARNING'
  ? [window.localStorage, `cacoin.license.seen.${new Date().toDateString()}`]
  : [window.sessionStorage, `cacoin.license.seen.${String(getAuthToken()).slice(-16)}`]);

const logout = () => {
  setAuthToken(null);
  window.location.reload();
};

/** Aviso de expiração (Admin e RH) e bloqueio do sistema quando a licença termina. */
export default function LicenseGate() {
  const [data, setData] = useState(null);
  const [warning, setWarning] = useState(false);
  const [renewing, setRenewing] = useState(false);

  const check = useCallback(() => {
    if (!getAuthToken()) return;
    getLicense().then((result) => {
      setData(result);
      const { license, audience } = result;
      if (WARNED.includes(license.state) && ['admin', 'hr'].includes(audience)) {
        const [storage, key] = seenKey(license);
        if (!storage.getItem(key)) setWarning(true);
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    check();
    const timer = window.setInterval(check, CHECK_EVERY);
    window.addEventListener(LICENSE_EVENT, check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(LICENSE_EVENT, check);
    };
  }, [check]);

  const locked = Boolean(data?.license.locked);
  useEffect(() => {
    const root = document.getElementById('root');
    if (!locked || !root) return undefined;
    root.style.filter = 'blur(8px)';
    root.inert = true;
    return () => {
      root.style.filter = '';
      root.inert = false;
    };
  }, [locked]);

  if (!data) return null;
  const { license, audience } = data;

  if (locked) {
    const mayActivate = ['admin', 'hr', 'teacher'].includes(audience) && !license.partition;
    return (
      <Dialog open fullWidth maxWidth="sm">
        <DialogTitle>{mayActivate ? 'Licença expirada ou por activar' : 'Sistema indisponível'}</DialogTitle>
        <DialogContent>
          {license.state === 'CLOCK' && audience === 'admin' && (
            <p>A data do servidor está atrasada. Corrija o relógio do servidor.</p>
          )}
          {mayActivate ? (
            <LicenseForm
              installationId={license.installationId}
              onActivated={() => window.location.reload()}
            />
          ) : (
            <p>Contacte a instituição.{license.partition && audience === 'admin'
              ? ' A licença activa-se no sistema principal.' : ''}</p>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={logout}>Terminar sessão</Button>
        </DialogActions>
      </Dialog>
    );
  }

  const staffOfficer = ['admin', 'hr'].includes(audience);
  const dismiss = () => {
    const [storage, key] = seenKey(license);
    storage.setItem(key, '1');
    setWarning(false);
  };
  const critical = license.state === 'CRITICAL';

  return (
    <>
      {staffOfficer && ['URGENT', 'CRITICAL'].includes(license.state) && (
        <button
          type="button"
          onClick={() => setRenewing(true)}
          style={{
            position: 'fixed', bottom: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 1200,
            border: 0, borderRadius: 20, padding: '8px 18px', cursor: 'pointer', color: '#fff',
            background: critical ? '#c62828' : '#b25e00',
          }}
        >
          A licença expira em {license.daysLeft} dia(s). Renovar
        </button>
      )}
      <Dialog open={warning} onClose={dismiss} fullWidth maxWidth="sm">
        <DialogTitle sx={{ color: critical ? 'error.main' : 'warning.main' }}>
          A licença expira em {license.daysLeft} dia(s)
        </DialogTitle>
        <DialogContent>
          <p>{expiryMessage(license)}</p>
          <p>Renovação anual: <strong>{license.annualFee.toLocaleString('pt-PT')} MT</strong></p>
        </DialogContent>
        <DialogActions>
          <Button onClick={dismiss}>Lembrar mais tarde</Button>
          <Button variant="contained" onClick={() => { dismiss(); setRenewing(true); }}>
            Renovar licença
          </Button>
        </DialogActions>
      </Dialog>
      <LicenseActivationDialog
        open={renewing}
        onClose={() => setRenewing(false)}
        onActivated={() => { setRenewing(false); check(); }}
      />
    </>
  );
}
