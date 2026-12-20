import { useEffect, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from '@mui/material';
import { getStaff, shareCertificate } from '../../services/api';
import { errorMessage } from './certificateUtils';

const staffName = (member) => [member.firstName, member.surname].filter(Boolean).join(' ');

/** Reencaminha o certificado a um funcionário de RH. */
export default function CertificateShareDialog({ certificate, onClose, onShared }) {
  const [staff, setStaff] = useState([]);
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!certificate) return;
    setError('');
    setSelected(null);
    getStaff('hr')
      .then((members) => {
        const active = members.filter((member) => member.active);
        setStaff(active);
        setSelected(active.find((member) => member.id === certificate.sharedToId) ?? null);
      })
      .catch((loadError) => setError(errorMessage(loadError)));
  }, [certificate]);

  const submit = async () => {
    if (!selected) {
      setError('Seleccione o funcionário de RH.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      onShared(await shareCertificate(certificate.id, selected.id));
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={Boolean(certificate)} onClose={() => !saving && onClose()} fullWidth maxWidth="xs">
      <DialogTitle>{certificate?.sharedToId ? 'Reencaminhar de novo ao RH' : 'Reencaminhar ao RH'}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
        <Autocomplete
          options={staff}
          value={selected}
          onChange={(_, member) => setSelected(member)}
          getOptionLabel={(member) => `${member.staffCode ?? ''} — ${staffName(member)}`}
          isOptionEqualToValue={(option, value) => option.id === value.id}
          noOptionsText="Sem funcionários de RH disponíveis"
          renderInput={(params) => (
            <TextField {...params} label="Funcionário de RH" size="small" sx={{ mt: 1 }} />
          )}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancelar</Button>
        <Button variant="contained" onClick={submit} disabled={saving}>
          {saving ? 'A guardar…' : 'Reencaminhar'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
