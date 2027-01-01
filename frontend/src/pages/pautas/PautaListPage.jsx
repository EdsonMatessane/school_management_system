import { systemDate } from '../../utils/systemDate';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TableCell,
  TableRow,
  TextField,
  Tooltip,
} from '@mui/material';
import { CheckCheck, RefreshCw, Trash2 } from 'lucide-react';
import CourseSelector from '../../components/CourseSelector';
import DataExportMenu from '../../components/DataExportMenu';
import SearchField from '../../components/SearchField';
import StandardTable from '../../components/StandardTable';
import {
  deletePauta,
  getCourses,
  getPautaYears,
  getPautas,
  completePauta,
  refreshPauta,
} from '../../services/api';
import { displayText } from '../../utils/displayText';
import { filterBySearch } from '../../utils/search';
import {
  approvalClass,
  approvalLabels,
  errorMessage,
  fieldText,
  formatGrade,
  statusClass,
  statusLabel,
} from './pautaUtils';

const baseColumns = [
  { key: 'studentCode', label: 'Código do Estudante' },
  { key: 'studentName', label: 'Nome' },
  { key: 'biNumber', label: 'BI' },
  { key: 'phone', label: 'Telefone' },
];

export default function PautaListPage() {
  const currentYear = systemDate().getFullYear();
  const [courses, setCourses] = useState([]);
  const [course, setCourse] = useState(null);
  const [years, setYears] = useState([currentYear]);
  const [year, setYear] = useState(currentYear);
  const [pautas, setPautas] = useState([]);
  const [modelTab, setModelTab] = useState('');
  const [deleteItem, setDeleteItem] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let mounted = true;
    Promise.all([getCourses(), getPautaYears()])
      .then(([loadedCourses, loadedYears]) => {
        if (!mounted) return;
        setCourses(loadedCourses.filter((item) => item.active));
        setYears(loadedYears);
      })
      .catch((loadError) => {
        if (mounted) setError(errorMessage(loadError));
      });
    return () => {
      mounted = false;
    };
  }, []);

  const courseId = course?.id ?? null;
  const load = useCallback(async () => {
    if (!courseId) {
      setPautas([]);
      return;
    }
    setLoading(true);
    try {
      setPautas(await getPautas({ year, courseId }));
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [courseId, year]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action, message, onDone) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(message);
      onDone?.();
      await load();
    } catch (actionError) {
      onDone?.();
      setError(errorMessage(actionError));
    } finally {
      setSaving(false);
    }
  };

  const modelTabs = useMemo(() => {
    const found = new Map();
    pautas.forEach((item) => {
      if (!found.has(item.model)) found.set(item.model, item.modelName);
    });
    return [...found].map(([code, name]) => ({ code, name }));
  }, [pautas]);
  const activeModel = modelTabs.find((item) => item.code === modelTab) ?? modelTabs[0];
  const modelPautas = useMemo(
    () => pautas.filter((item) => item.model === activeModel?.code),
    [pautas, activeModel],
  );
  const fieldColumns = useMemo(() => (modelPautas[0]?.fields ?? []).map((field) => ({
    key: field.code,
    label: field.label,
  })), [modelPautas]);
  const columns = useMemo(
    () => [...baseColumns, ...fieldColumns, { key: 'approval', label: 'Aprovação' }],
    [fieldColumns],
  );
  const tableColumns = useMemo(
    () => [...columns, { key: 'actions', label: 'Acções', align: 'right' }],
    [columns],
  );

  const rows = useMemo(() => filterBySearch(modelPautas, searchTerm, (item) => [
    item.studentCode,
    item.studentName,
    item.biNumber,
    item.phone,
    statusLabel(item.result),
  ]), [modelPautas, searchTerm]);
  const exportRows = rows.map((item) => ({
    studentCode: item.studentCode,
    studentName: displayText(item.studentName),
    biNumber: displayText(item.biNumber),
    phone: displayText(item.phone),
    ...Object.fromEntries(item.fields.map((field) => [
      field.code,
      fieldText(field, formatGrade, statusLabel),
    ])),
    approval: approvalLabels[item.status] ?? '',
  }));
  const title = course ? `Pauta ${activeModel ? `${activeModel.name} ` : ''}${year}` : 'Pauta';
  const details = course ? [
    ...(activeModel ? [{ label: 'Modelo', value: activeModel.name }] : []),
    { label: 'Curso', value: displayText(course.name) },
    { label: 'Categoria', value: displayText(course.categoryName) },
    { label: 'Nível', value: displayText(course.levelName) },
    { label: 'Modalidade', value: displayText(course.modalityName) },
  ] : [];

  return (
    <section className="cacoin-course-page">
      <header className="cacoin-page-heading">
        <div>
          <p className="cacoin-eyebrow">Estudantes</p>
          <h1>Pautas</h1>
        </div>
        <div className="cacoin-page-heading-actions">
          <SearchField value={searchTerm} onChange={setSearchTerm} />
          <DataExportMenu
            columns={columns}
            rows={exportRows}
            filename={`pauta-${year}`}
            title={title}
            details={details}
            signature
            disabled={loading || !course}
            onError={(exportError) => setError(errorMessage(exportError))}
          />
        </div>
      </header>
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      <form className="cacoin-test-registration-form" onSubmit={(event) => event.preventDefault()}>
        <TextField
          select
          size="small"
          label="Ano"
          value={year}
          onChange={(event) => setYear(Number(event.target.value))}
        >
          {years.map((item) => (
            <MenuItem key={item} value={item}>{item}</MenuItem>
          ))}
        </TextField>
        <CourseSelector courses={courses} onChange={setCourse} />
      </form>
      {modelTabs.length > 1 && (
        <Tabs
          value={activeModel.code}
          onChange={(_, value) => setModelTab(value)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ mb: 1 }}
        >
          {modelTabs.map((item) => (
            <Tab key={item.code} value={item.code} label={item.name} />
          ))}
        </Tabs>
      )}
      <StandardTable
        audit="PautaEntry"
        ariaLabel="Pautas"
        columns={tableColumns}
        emptyMessage={!course
          ? 'Selecione o curso, a categoria, o nível e a modalidade.'
          : searchTerm.trim()
            ? 'Nenhum registo corresponde à pesquisa.'
            : 'Ainda não existem pautas lançadas para este curso e ano.'}
        loading={loading}
        rows={rows}
        renderRow={(row, rowNumber) => (
          <TableRow key={row.id} hover>
            <TableCell>{rowNumber}</TableCell>
            <TableCell>{row.studentCode}</TableCell>
            <TableCell>{displayText(row.studentName)}</TableCell>
            <TableCell>{displayText(row.biNumber)}</TableCell>
            <TableCell>{displayText(row.phone)}</TableCell>
            {row.fields.map((field) => (
              <TableCell key={field.code}>
                {field.kind === 'STATUS' ? (
                  field.text ? (
                    <span className={`cacoin-status-badge ${statusClass(field.text)}`}>
                      {statusLabel(field.text)}
                    </span>
                  ) : ''
                ) : formatGrade(field.value)}
              </TableCell>
            ))}
            <TableCell>
              <span className={`cacoin-status-badge ${approvalClass(row.status)}`}>
                {approvalLabels[row.status] ?? ''}
              </span>
            </TableCell>
            <TableCell align="right">
              <Stack direction="row" justifyContent="flex-end" spacing={0.5}>
                {(row.status === 'DRAFT' || row.status === 'REJECTED') && (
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
                )}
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
                <Tooltip title="Apagar">
                  <span>
                    <IconButton
                      className="cacoin-table-action-delete"
                      aria-label={`Apagar pauta de ${row.studentCode}`}
                      disabled={saving}
                      onClick={() => setDeleteItem(row)}
                    >
                      <Trash2 size={17} />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            </TableCell>
          </TableRow>
        )}
      />

      <Dialog open={Boolean(deleteItem)} onClose={() => !saving && setDeleteItem(null)} fullWidth maxWidth="xs">
        <DialogTitle>Apagar pauta</DialogTitle>
        <DialogContent>
          Apagar a pauta de {deleteItem?.studentCode} — {displayText(deleteItem?.studentName)}?
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteItem(null)} disabled={saving}>Cancelar</Button>
          <Button
            color="error"
            variant="contained"
            disabled={saving}
            onClick={() => run(
              () => deletePauta(deleteItem.id),
              'Pauta apagada.',
              () => setDeleteItem(null),
            )}
          >
            {saving ? 'A apagar…' : 'Apagar'}
          </Button>
        </DialogActions>
      </Dialog>
    </section>
  );
}
