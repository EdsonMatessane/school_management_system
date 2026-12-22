import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, IconButton, TableCell, TableRow, Tooltip } from '@mui/material';
import { Eye, History, Pencil, Plus, Send } from 'lucide-react';
import SearchField from '../../components/SearchField';
import StandardTable from '../../components/StandardTable';
import CourseFilterFields, {
  emptyCourseFilters,
  filterByCourseFilters,
} from '../../components/CourseFilterFields';
import { getCertificates, getCourses } from '../../services/api';
import { toDisplayDate } from '../../utils/date';
import { filterBySearch } from '../../utils/search';
import { certificateStatusClasses, certificateStatusLabels } from '../../utils/certificateModels';
import CertificateFormDialog from './CertificateFormDialog';
import CertificatePreviewDialog from './CertificatePreviewDialog';
import CertificateShareDialog from './CertificateShareDialog';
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
  { key: 'average', label: 'Média' },
  { key: 'issueDate', label: 'Emissão' },
  { key: 'sharedTo', label: 'Reencaminhado a' },
  { key: 'status', label: 'Estado' },
  { key: 'actions', label: 'Acções', align: 'right' },
];

/** Gestão de Certificados (administrador): gerar, ver, editar e reencaminhar ao RH. */
export default function CertificateManagementPage({ stage = 'all' }) {
  const [certificates, setCertificates] = useState([]);
  const [courses, setCourses] = useState([]);
  const [filters, setFilters] = useState(emptyCourseFilters);
  const [staging, setStaging] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [previewing, setPreviewing] = useState(null);
  const [sharing, setSharing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setCertificates(await getCertificates());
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

  const current = certificateStages[stage] ?? certificateStages.all;

  const rows = useMemo(() => filterBySearch(
    filterByCourseFilters(certificates.filter(current.match), courses, filters),
    searchTerm,
    (item) => [
      item.number,
      item.studentCode,
      item.studentName,
      item.studentPhone,
      item.courseName,
      item.categoryName,
      item.levelName,
      item.modalityName,
      item.modelName,
      item.sharedToName,
      certificateStatusLabels[item.status],
    ],
  ), [certificates, courses, filters, searchTerm, current]);

  const openForm = (certificate = null) => {
    setEditing(certificate);
    setFormOpen(true);
  };

  return (
    <section className="cacoin-course-page">
      <header className="cacoin-page-heading">
        <div>
          <p className="cacoin-eyebrow">Gestão de Certificados</p>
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
          {stage === 'all' && (
            <Button variant="contained" startIcon={<Plus size={17} />} onClick={() => openForm()}>
              Gerar certificado
            </Button>
          )}
        </div>
      </header>
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      <CourseFilterFields courses={courses} filters={filters} onChange={setFilters} />
      <StandardTable
        ariaLabel="Certificados"
        columns={columns}
        loading={loading}
        rows={rows}
        emptyMessage={searchTerm.trim() || filters.courseId
          ? 'Nenhum certificado corresponde à pesquisa.'
          : current.empty}
        renderRow={(row, rowNumber) => (
          <TableRow key={row.id} hover>
            <TableCell>{rowNumber}</TableCell>
            <TableCell>{row.number}</TableCell>
            <TableCell>{`${row.studentCode} — ${row.studentName}`}</TableCell>
            <CertificateCourseCells row={row} />
            <TableCell>{row.modelName}</TableCell>
            <TableCell>{row.finalAverage ?? '—'}</TableCell>
            <TableCell>{toDisplayDate(row.content.issueDate)}</TableCell>
            <TableCell>{row.sharedToName ? `${row.sharedToCode} — ${row.sharedToName}` : '—'}</TableCell>
            <TableCell>
              <span className={`cacoin-status-badge ${certificateStatusClasses[row.status]}`}>
                {certificateStatusLabels[row.status]}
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
              {stage === 'all' && !row.sharedToId && (
                <Tooltip title="Editar">
                  <IconButton size="small" aria-label="Editar certificado" onClick={() => openForm(row)}>
                    <Pencil size={17} />
                  </IconButton>
                </Tooltip>
              )}
              {stage === 'all' && !row.printedAt && (
                <Tooltip title={row.sharedToId ? 'Reencaminhar de novo ao RH' : 'Reencaminhar ao RH'}>
                  <IconButton size="small" aria-label="Reencaminhar ao RH" onClick={() => setSharing(row)}>
                    <Send size={17} />
                  </IconButton>
                </Tooltip>
              )}
            </TableCell>
          </TableRow>
        )}
      />
      <CertificateFormDialog
        open={formOpen}
        certificate={editing}
        onClose={() => setFormOpen(false)}
        onSaved={(saved, wasEditing) => {
          setFormOpen(false);
          setNotice(wasEditing ? 'Certificado actualizado.' : `Certificado ${saved.number} gerado.`);
          load();
          if (!wasEditing) setPreviewing(saved);
        }}
      />
      <CertificatePreviewDialog
        certificate={previewing}
        onClose={() => setPreviewing(null)}
      />
      <CertificateStageDialog certificate={staging} onClose={() => setStaging(null)} />
      <CertificateShareDialog
        certificate={sharing}
        onClose={() => setSharing(null)}
        onShared={(saved) => {
          setSharing(null);
          setNotice(`Certificado ${saved.number} reencaminhado a ${saved.sharedToName}.`);
          load();
        }}
      />
    </section>
  );
}
