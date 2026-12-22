import { useEffect, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { getLicense } from '../services/api';
import LicenseForm from './LicenseForm';

/** Pedido de activação (renovação) da licença. */
export default function LicenseActivationDialog({ open, message, onClose, onActivated }) {
  const [license, setLicense] = useState(null);

  useEffect(() => {
    if (open) getLicense().then((result) => setLicense(result.license)).catch(() => {});
  }, [open]);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Activar licença</DialogTitle>
      <DialogContent>
        {message && <Alert severity="warning" sx={{ mb: 1 }}>{message}</Alert>}
        {license?.partition ? (
          <p>Active a licença no sistema principal. As repartições dependem dele.</p>
        ) : (
          <LicenseForm installationId={license?.installationId} onActivated={onActivated} />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
      </DialogActions>
    </Dialog>
  );
}
