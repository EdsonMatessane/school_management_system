import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, IconButton, TableCell, TableRow, Tooltip } from '@mui/material';
import { CircleCheck, Eye } from 'lucide-react';
import SearchField from '../../components/SearchField';
import StandardTable from '../../components/StandardTable';
import { getSharedCertificates, receiveCertificate } from '../../services/api';
import { toDisplayDate } from '../../utils/date';
import { filterBySearch } from '../../utils/search';
import { certificateStatusClasses } from '../../utils/certificateModels';
import CertificatePreviewDialog from './CertificatePreviewDialog';
import { errorMessage } from './certificateUtils';

const columns = [
  { key: 'number', label: 'N.º' },
  { key: 'student', label: 'Estudante' },
  { key: 'model', label: 'Modelo' },
  { key: 'sharedAt', label: 'Recebido do administrador em' },
  { key: 'status', label: 'Estado' },
  { key: 'actions', label: 'Acções', align: 'right' },
];

const isoDate = (instant) => (instant ? toDisplayDate(String(instant).slice(0, 10)) : '—');

/** Certificados Compartilhados (RH): os que o administrador reencaminhou, a marcar como recebidos. */
export default function SharedCertificatesPage() {
  const [certificates, setCertificates] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [previewing, setPreviewing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setCertificates(await getSharedCertificates());
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markReceived = async (row) => {
    setSavingId(row.id);
    setError('');
    try {
      await receiveCertificate(row.id);
      setNotice(`Certificado ${row.number} marcado como recebido. O administrador foi notificado.`);
      await load();
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSavingId(null);
    }
  };

  const rows = useMemo(() => filterBySearch(certificates, searchTerm, (item) => [
    item.number, item.studentCode, item.studentName, item.modelName,
  ]), [certificates, searchTerm]);

  return (
    <section className="cacoin-course-page">
      <header className="cacoin-page-heading">
        <div>
          <p className="cacoin-eyebrow">Certificados Compartilhados</p>
          <h1>Certificados recebidos</h1>
        </div>
        <div className="cacoin-page-heading-actions">
          <SearchField value={searchTerm} onChange={setSearchTerm} />
        </div>
      </header>
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      <StandardTable
        ariaLabel="Certificados compartilhados"
        columns={columns}
        loading={loading}
        rows={rows}
        emptyMessage={searchTerm.trim()
          ? 'Nenhum certificado corresponde à pesquisa.'
          : 'Ainda não recebeu certificados.'}
        renderRow={(row, rowNumber) => {
          const received = row.status === 'RECEIVED';
          return (
            <TableRow key={row.id} hover>
              <TableCell>{rowNumber}</TableCell>
              <TableCell>{row.number}</TableCell>
              <TableCell>{`${row.studentCode} — ${row.studentName}`}</TableCell>
              <TableCell>{row.modelName}</TableCell>
              <TableCell>{isoDate(row.sharedAt)}</TableCell>
              <TableCell>
                <span className={`cacoin-status-badge ${certificateStatusClasses[row.status]}`}>
                  {received ? 'Recebido' : 'Por receber'}
                </span>
              </TableCell>
              <TableCell align="right">
                <Tooltip title="Ver / descarregar">
                  <IconButton size="small" aria-label="Ver certificado" onClick={() => setPreviewing(row)}>
                    <Eye size={17} />
                  </IconButton>
                </Tooltip>
                {!received && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<CircleCheck size={16} />}
                    disabled={savingId === row.id}
                    onClick={() => markReceived(row)}
                    sx={{ ml: 1 }}
                  >
                    Marcar como recebido
                  </Button>
                )}
              </TableCell>
            </TableRow>
          );
        }}
      />
      <CertificatePreviewDialog
        certificate={previewing}
        onClose={() => setPreviewing(null)}
      />
    </section>
  );
}
