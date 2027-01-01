import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TableCell,
  TableRow,
  TextField,
  Tooltip,
} from '@mui/material';
import { Ban, CheckCheck } from 'lucide-react';
import DataExportMenu from '../../components/DataExportMenu';
import SearchField from '../../components/SearchField';
import StandardTable from '../../components/StandardTable';
import { approvePauta, getPautas, rejectPauta } from '../../services/api';
import { displayText } from '../../utils/displayText';
import { filterBySearch } from '../../utils/search';
import { errorMessage, formatGrade } from './pautaUtils';

const columns = [
  { key: 'studentCode', label: 'Código do Estudante' },
  { key: 'studentName', label: 'Nome' },
  { key: 'courseName', label: 'Curso' },
  { key: 'modelName', label: 'Modelo' },
  { key: 'academicYear', label: 'Ano' },
  { key: 'finalValue', label: 'Média Final' },
];

export default function PautaPendingPage() {
  const [pautas, setPautas] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPautas(await getPautas({ status: 'PENDING' }));
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(() => filterBySearch(pautas, searchTerm, (item) => [
    item.studentCode,
    item.studentName,
    item.courseName,
    item.modelName,
    item.academicYear,
  ]), [pautas, searchTerm]);

  const approve = async (row) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await approvePauta(row.id);
      setNotice(`Pauta de ${row.studentCode} aprovada.`);
      await load();
    } catch (approveError) {
      setError(errorMessage(approveError));
    } finally {
      setSaving(false);
    }
  };

  const reject = async () => {
    if (!reason.trim()) {
      setReasonError('Indique o motivo da rejeição.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await rejectPauta(rejecting.id, reason.trim());
      setNotice(`Pauta de ${rejecting.studentCode} rejeitada.`);
      setRejecting(null);
      await load();
    } catch (rejectError) {
      setReasonError(errorMessage(rejectError));
    } finally {
      setSaving(false);
    }
  };

  const exportRows = rows.map((item) => ({
    studentCode: item.studentCode,
    studentName: displayText(item.studentName),
    courseName: displayText(item.courseName),
    modelName: displayText(item.modelName),
    academicYear: item.academicYear,
    finalValue: formatGrade(item.finalValue ?? item.finalAverage),
  }));

  return (
    <section className="cacoin-course-page">
      <header className="cacoin-page-heading">
        <div>
          <p className="cacoin-eyebrow">Pautas</p>
          <h1>Pautas Pendentes</h1>
        </div>
        <div className="cacoin-page-heading-actions">
          <SearchField value={searchTerm} onChange={setSearchTerm} />
          <DataExportMenu
            columns={columns}
            rows={exportRows}
            filename="pautas-pendentes"
            title="Pautas Pendentes"
            signature
            disabled={loading}
            onError={(exportError) => setError(exportError.message)}
          />
        </div>
      </header>
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      <StandardTable
        audit="PautaEntry"
        ariaLabel="Pautas pendentes"
        columns={[...columns, { key: 'actions', label: 'Acções', align: 'right' }]}
        emptyMessage={searchTerm.trim()
          ? 'Nenhum registo corresponde à pesquisa.'
          : 'Não existem pautas pendentes de aprovação.'}
        loading={loading}
        rows={rows}
        renderRow={(row, rowNumber) => (
          <TableRow key={row.id} hover>
            <TableCell>{rowNumber}</TableCell>
            <TableCell>{row.studentCode}</TableCell>
            <TableCell>{displayText(row.studentName)}</TableCell>
            <TableCell>{displayText(row.courseName)}</TableCell>
            <TableCell>{displayText(row.modelName)}</TableCell>
            <TableCell>{row.academicYear}</TableCell>
            <TableCell>{formatGrade(row.finalValue ?? row.finalAverage)}</TableCell>
            <TableCell align="right">
              <Stack direction="row" justifyContent="flex-end" spacing={0.5}>
                <Tooltip title="Aprovar">
                  <span>
                    <IconButton
                      aria-label={`Aprovar pauta de ${row.studentCode}`}
                      disabled={saving}
                      onClick={() => approve(row)}
                    >
                      <CheckCheck size={17} />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title="Rejeitar">
                  <span>
                    <IconButton
                      className="cacoin-table-action-delete"
                      aria-label={`Rejeitar pauta de ${row.studentCode}`}
                      disabled={saving}
                      onClick={() => {
                        setReason('');
                        setReasonError('');
                        setRejecting(row);
                      }}
                    >
                      <Ban size={17} />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            </TableCell>
          </TableRow>
        )}
      />
      <Dialog open={Boolean(rejecting)} onClose={() => !saving && setRejecting(null)} fullWidth maxWidth="sm">
        <DialogTitle>Rejeitar pauta</DialogTitle>
        <DialogContent>
          {reasonError && <Alert severity="error" sx={{ mb: 1 }}>{reasonError}</Alert>}
          <TextField
            required
            fullWidth
            multiline
            minRows={3}
            size="small"
            label="Motivo de rejeição"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRejecting(null)} disabled={saving}>Cancelar</Button>
          <Button variant="contained" color="error" disabled={saving} onClick={reject}>
            {saving ? 'A rejeitar…' : 'Rejeitar'}
          </Button>
        </DialogActions>
      </Dialog>
    </section>
  );
}
