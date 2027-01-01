import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton,
  LinearProgress, TableCell, TableRow, Tooltip, Typography,
} from '@mui/material';
import { DatabaseBackup, Download, RotateCcw, Upload } from 'lucide-react';
import StandardTable from '../../../components/StandardTable';
import { api, getAuthToken } from '../../../services/api';

const errorMessage = (error) => error.response?.data?.message ?? 'Não foi possível concluir a operação.';
const dateTime = (value) => new Date(value).toLocaleString('pt-PT', { timeZone: 'Africa/Maputo' });
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

export default function BackupManagement() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [restoring, setRestoring] = useState(null);
  const fileInput = useRef(null);
  const busy = progress !== null;

  const load = useCallback(() => api.get('/backups')
    .then(({ data }) => setRows(data))
    .catch((failure) => setError(errorMessage(failure)))
    .finally(() => setLoading(false)), []);

  useEffect(() => { load(); }, [load]);

  const run = async (label, request) => {
    setError('');
    setNotice('');
    setProgress({ label, percent: 0 });
    try {
      let { data: job } = await request();
      const restore = job.type === 'RESTORE';
      while (job.state === 'RUNNING') {
        setProgress({ label: restore ? 'A actualizar o sistema' : label, percent: job.percent });
        await wait(700);
        ({ data: job } = await api.get(`/backups/job/${job.key}`));
      }
      if (job.state === 'FAILED') throw new Error(job.message);
      setProgress({ label, percent: 100 });
      await wait(600);
      if (restore) {
        window.location.reload();
        return;
      }
      setNotice('Backup criado.');
      await load();
    } catch (failure) {
      setError(failure.response ? errorMessage(failure) : failure.message);
    }
    setProgress(null);
  };

  const upload = (file) => run('A carregar o ficheiro', () => api.post('/backups/upload', file, {
    headers: { 'Content-Type': 'application/octet-stream' },
    onUploadProgress: ({ loaded, total }) => setProgress({
      label: 'A carregar o ficheiro', percent: Math.round((loaded * 100) / (total || file.size)),
    }),
  }));

  const download = (id) => {
    const link = document.createElement('a');
    const token = getAuthToken();
    link.href = `${api.defaults.baseURL}/backups/${id}/download${token ? `?access_token=${encodeURIComponent(token)}` : ''}`;
    link.click();
  };

  return (
    <section className="cacoin-course-page cacoin-settings-page">
      <header className="cacoin-page-heading">
        <div>
          <h1><DatabaseBackup size={23} aria-hidden="true" /> Backup &amp; Migration</h1>
        </div>
      </header>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}
      <section className="cacoin-settings-card">
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
          <Button variant="contained" disabled={busy} startIcon={<DatabaseBackup size={18} />}
            onClick={() => run('A criar o backup', () => api.post('/backups'))}>
            Criar backup
          </Button>
          <Button variant="outlined" disabled={busy} startIcon={<Upload size={18} />}
            onClick={() => fileInput.current.click()}>
            Upload de backup
          </Button>
          <input ref={fileInput} type="file" accept=".zip" hidden onChange={(event) => {
            const file = event.target.files[0];
            event.target.value = '';
            if (file) setRestoring({ file, name: file.name });
          }} />
        </Box>
        {busy && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2">{progress.label}: {progress.percent}%</Typography>
            <LinearProgress variant="determinate" value={progress.percent} />
          </Box>
        )}
        <StandardTable
          ariaLabel="Backups"
          columns={[
            { key: 'id', label: 'Backup ID' },
            { key: 'createdAt', label: 'Data/Hora do Backup' },
            { key: 'author', label: 'Autor' },
            { key: 'method', label: 'Método' },
            { key: 'actions', label: 'Acções', align: 'right' },
          ]}
          emptyMessage="Não existem backups."
          loading={loading}
          rows={rows}
          renderRow={(row, number) => (
            <TableRow key={row.id} hover>
              <TableCell>{number}</TableCell>
              <TableCell>{row.id}</TableCell>
              <TableCell>{dateTime(row.createdAt)}</TableCell>
              <TableCell>{row.author}</TableCell>
              <TableCell>{row.method}</TableCell>
              <TableCell align="right">
                <Tooltip title="Baixar">
                  <IconButton aria-label={`Baixar ${row.id}`} onClick={() => download(row.id)}>
                    <Download size={17} />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Restaurar">
                  <span>
                    <IconButton aria-label={`Restaurar ${row.id}`} disabled={busy}
                      onClick={() => setRestoring({ id: row.id, name: row.id })}>
                      <RotateCcw size={17} />
                    </IconButton>
                  </span>
                </Tooltip>
              </TableCell>
            </TableRow>
          )}
        />
      </section>
      <Dialog open={Boolean(restoring)} onClose={() => setRestoring(null)}>
        <DialogTitle>Actualizar o sistema</DialogTitle>
        <DialogContent>
          Todos os dados actuais serão substituídos pelos do backup {restoring?.name}.
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRestoring(null)}>Cancelar</Button>
          <Button variant="contained" color="error" onClick={() => {
            const { file, id } = restoring;
            setRestoring(null);
            if (file) upload(file);
            else run('A actualizar o sistema', () => api.post(`/backups/${id}/restore`));
          }}>
            Actualizar
          </Button>
        </DialogActions>
      </Dialog>
    </section>
  );
}
