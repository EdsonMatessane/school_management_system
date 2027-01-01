import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, IconButton, Stack, TableCell, TableRow, Tooltip } from '@mui/material';
import { CheckCheck, RefreshCw } from 'lucide-react';
import DataExportMenu from '../../components/DataExportMenu';
import SearchField from '../../components/SearchField';
import StandardTable from '../../components/StandardTable';
import { completePauta, getPautas, refreshPauta } from '../../services/api';
import { formatDateTime } from '../../utils/date';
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
  { key: 'rejectionReason', label: 'Motivo de Rejeição' },
  { key: 'rejectedAt', label: 'Rejeitada em' },
  { key: 'rejectedBy', label: 'Rejeitada por' },
];

export default function PautaRejectedPage() {
  const [pautas, setPautas] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPautas(await getPautas({ status: 'REJECTED' }));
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
    item.rejectionReason,
    item.rejectedBy,
  ]), [pautas, searchTerm]);

  const run = async (action, message) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(message);
      await load();
    } catch (actionError) {
      setError(errorMessage(actionError));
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
    rejectionReason: displayText(item.rejectionReason),
    rejectedAt: formatDateTime(item.rejectedAt),
    rejectedBy: displayText(item.rejectedBy),
  }));

  return (
    <section className="cacoin-course-page">
      <header className="cacoin-page-heading">
        <div>
          <p className="cacoin-eyebrow">Pautas</p>
          <h1>Pautas Rejeitadas</h1>
        </div>
        <div className="cacoin-page-heading-actions">
          <SearchField value={searchTerm} onChange={setSearchTerm} />
          <DataExportMenu
            columns={columns}
            rows={exportRows}
            filename="pautas-rejeitadas"
            title="Pautas Rejeitadas"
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
        ariaLabel="Pautas rejeitadas"
        columns={[...columns, { key: 'actions', label: 'Acções', align: 'right' }]}
        emptyMessage={searchTerm.trim()
          ? 'Nenhum registo corresponde à pesquisa.'
          : 'Não existem pautas rejeitadas.'}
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
            <TableCell>{displayText(row.rejectionReason)}</TableCell>
            <TableCell>{formatDateTime(row.rejectedAt)}</TableCell>
            <TableCell>{displayText(row.rejectedBy)}</TableCell>
            <TableCell align="right">
              <Stack direction="row" justifyContent="flex-end" spacing={0.5}>
                <Tooltip title="Actualizar com as notas actuais">
                  <span>
                    <IconButton
                      aria-label={`Actualizar pauta de ${row.studentCode}`}
                      disabled={saving}
                      onClick={() => run(
                        () => refreshPauta(row.id),
                        `Pauta de ${row.studentCode} actualizada.`,
                      )}
                    >
                      <RefreshCw size={17} />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title="Concluir">
                  <span>
                    <IconButton
                      aria-label={`Concluir pauta de ${row.studentCode}`}
                      disabled={saving}
                      onClick={() => run(
                        () => completePauta(row.id),
                        `Pauta de ${row.studentCode} concluída e enviada para aprovação do administrador.`,
                      )}
                    >
                      <CheckCheck size={17} />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            </TableCell>
          </TableRow>
        )}
      />
    </section>
  );
}
