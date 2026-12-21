import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, IconButton, TableCell, TableRow, Tooltip } from '@mui/material';
import { CircleCheck, Eye, History } from 'lucide-react';
import SearchField from '../../components/SearchField';
import StandardTable from '../../components/StandardTable';
import CourseFilterFields, {
  emptyCourseFilters,
  filterByCourseFilters,
} from '../../components/CourseFilterFields';
import {
  getCourses,
  getSharedCertificates,
  markCertificateDelivered,
  markCertificatePrinted,
  receiveCertificate,
} from '../../services/api';
import { toDisplayDate } from '../../utils/date';
import { filterBySearch } from '../../utils/search';
import { certificateStatusClasses } from '../../utils/certificateModels';
import CertificatePreviewDialog from './CertificatePreviewDialog';
import CertificateStageDialog from './CertificateStageDialog';
import CertificateZipButton from './CertificateZipButton';
import {
  certificateCourseColumns,
  CertificateCourseCells,
  certificateStages,
} from './certificateListUtils';
import { errorMessage } from './certificateUtils';

const columns = [
  { key: 'number', label: 'N.º' },
  { key: 'student', label: 'Estudante' },
  ...certificateCourseColumns,
  { key: 'model', label: 'Modelo' },
  { key: 'sharedAt', label: 'Recebido do administrador em' },
  { key: 'status', label: 'Estado' },
  { key: 'actions', label: 'Acções', align: 'right' },
];

// Acção do RH em cada estágio: recebido → por imprimir → por entregar → entregue.
const stageActions = {
  shared: {
    label: 'Marcar como recebido',
    call: receiveCertificate,
    done: (number) => `Certificado ${number} marcado como recebido. O administrador foi notificado.`,
  },
  toPrint: {
    label: 'Marcar como impresso',
    call: markCertificatePrinted,
    done: (number) => `Certificado ${number} marcado como impresso.`,
  },
  toDeliver: {
    label: 'Marcar como entregue',
    call: markCertificateDelivered,
    done: (number) => `Certificado ${number} marcado como entregue.`,
  },
};

const hrStatusLabels = {
  SHARED: 'Por receber',
  RECEIVED: 'Por imprimir',
  PRINTED: 'Por entregar',
  DELIVERED: 'Entregue',
};

const isoDate = (instant) => (instant ? toDisplayDate(String(instant).slice(0, 10)) : '—');

/** Certificados Compartilhados (RH): os que o administrador reencaminhou, a marcar como recebidos. */
export default function SharedCertificatesPage({ stage = 'shared' }) {
  const [certificates, setCertificates] = useState([]);
  const [courses, setCourses] = useState([]);
  const [filters, setFilters] = useState(emptyCourseFilters);
  const [staging, setStaging] = useState(null);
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

  useEffect(() => {
    getCourses().then(setCourses).catch((loadError) => setError(errorMessage(loadError)));
  }, []);

  const current = certificateStages[stage] ?? certificateStages.shared;
  const action = stageActions[stage];

  const runAction = async (row) => {
    setSavingId(row.id);
    setError('');
    try {
      await action.call(row.id);
      setNotice(action.done(row.number));
      await load();
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSavingId(null);
    }
  };

  const rows = useMemo(() => filterBySearch(
    filterByCourseFilters(certificates.filter(current.match), courses, filters),
    searchTerm,
    (item) => [
      item.number, item.studentCode, item.studentName, item.studentPhone, item.courseName,
      item.categoryName, item.levelName, item.modalityName, item.modelName,
    ],
  ), [certificates, courses, filters, searchTerm, current]);

  return (
    <section className="cacoin-course-page">
      <header className="cacoin-page-heading">
        <div>
          <p className="cacoin-eyebrow">Certificados Compartilhados</p>
          <h1>{current.label}</h1>
        </div>
        <div className="cacoin-page-heading-actions">
          <SearchField value={searchTerm} onChange={setSearchTerm} />
          {stage === 'toPrint' && (
            <CertificateZipButton
              rows={rows}
              zipName="certificados-por-imprimir.zip"
              onError={setError}
            />
          )}
        </div>
      </header>
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      <CourseFilterFields courses={courses} filters={filters} onChange={setFilters} />
      <StandardTable
        ariaLabel="Certificados compartilhados"
        columns={columns}
        loading={loading}
        rows={rows}
        emptyMessage={searchTerm.trim() || filters.courseId
          ? 'Nenhum certificado corresponde à pesquisa.'
          : current.empty}
        renderRow={(row, rowNumber) => {
          return (
            <TableRow key={row.id} hover>
              <TableCell>{rowNumber}</TableCell>
              <TableCell>{row.number}</TableCell>
              <TableCell>{`${row.studentCode} — ${row.studentName}`}</TableCell>
              <CertificateCourseCells row={row} />
              <TableCell>{row.modelName}</TableCell>
              <TableCell>{isoDate(row.sharedAt)}</TableCell>
              <TableCell>
                <span className={`cacoin-status-badge ${certificateStatusClasses[row.status]}`}>
                  {hrStatusLabels[row.status]}
                </span>
              </TableCell>
              <TableCell align="right">
                <Tooltip title="Ver / descarregar">
                  <IconButton size="small" aria-label="Ver certificado" onClick={() => setPreviewing(row)}>
                    <Eye size={17} />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Ver estágio">
                  <IconButton size="small" aria-label="Ver estágio" onClick={() => setStaging(row)}>
                    <History size={17} />
                  </IconButton>
                </Tooltip>
                {action && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<CircleCheck size={16} />}
                    disabled={savingId === row.id}
                    onClick={() => runAction(row)}
                    sx={{ ml: 1 }}
                  >
                    {action.label}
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
      <CertificateStageDialog certificate={staging} onClose={() => setStaging(null)} />
    </section>
  );
}
