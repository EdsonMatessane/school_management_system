import { useState } from 'react';
import { Alert, Button, Stack, TextField } from '@mui/material';
import { Upload } from 'lucide-react';
import { activateLicense } from '../services/api';

/** Colar o código (ou carregar o ficheiro .lic) e activar. */
export default function LicenseForm({ installationId, onActivated }) {
  const [code, setCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) setCode((await file.text()).trim());
  };

  const activate = async () => {
    setSaving(true);
    setError('');
    try {
      onActivated(await activateLicense(code));
    } catch (activationError) {
      setError(activationError.response?.data?.message || 'Não foi possível activar a licença.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack spacing={1.5} sx={{ pt: 1 }}>
      {installationId && <span>ID da instalação: <strong>{installationId}</strong></span>}
      {error && <Alert severity="error">{error}</Alert>}
      <TextField
        label="Código de licença"
        size="small"
        multiline
        minRows={3}
        fullWidth
        value={code}
        onChange={(event) => setCode(event.target.value)}
      />
      <Stack direction="row" spacing={1} justifyContent="flex-end">
        <Button component="label" startIcon={<Upload size={16} />}>
          Carregar .lic
          <input type="file" accept=".lic,.txt" hidden onChange={load} />
        </Button>
        <Button variant="contained" disabled={saving || !code.trim()} onClick={activate}>
          {saving ? 'A activar…' : 'Activar'}
        </Button>
      </Stack>
    </Stack>
  );
}
