import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
} from '@mui/material';
import { Plus, Trash2 } from 'lucide-react';
import CourseSelector from './CourseSelector';
import {
  addStudentCourses,
  getCourses,
  getStudentCourseProgress,
  getStudentCourses,
} from '../services/api';
import CourseProgressDialog, { CourseProgressMini } from './CourseProgressDialog';
import { displayText } from '../utils/displayText';
import { formatMoney as formatMoneyValue } from '../utils/money';

const formatMoney = (amount) => formatMoneyValue(amount, { empty: '' });
const formatDuration = (months) => (months ? `${months} ${months === 1 ? 'mês' : 'meses'}` : '');

const noWrap = { whiteSpace: 'nowrap' };

const messageOf = (error) =>
  error.response?.data?.message || error.message || 'Não foi possível concluir a operação.';

/**
 * Cursos de um estudante. Com {@code studentId} inscreve de imediato; sem ele guarda os cursos
 * escolhidos em {@code staged} para serem inscritos quando o estudante for criado.
 */
export default function StudentCoursesPanel({
  studentId,
  staged = [],
  onStagedChange,
  primaryCourseId,
  onAdded,
}) {
  const [courses, setCourses] = useState([]);
  const [enrolled, setEnrolled] = useState([]);
  const [progress, setProgress] = useState([]);
  const [progressOpen, setProgressOpen] = useState(null);
  const [selected, setSelected] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [loadedCourses, loadedEnrolled, loadedProgress] = await Promise.all([
        getCourses(),
        studentId ? getStudentCourses(studentId) : Promise.resolve([]),
        studentId ? getStudentCourseProgress(studentId) : Promise.resolve([]),
      ]);
      setCourses(loadedCourses.filter((item) => item.active));
      setEnrolled(loadedEnrolled);
      setProgress(loadedProgress);
    } catch (loadError) {
      setError(messageOf(loadError));
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  const taken = new Set([
    ...enrolled.map((item) => item.courseId),
    ...staged.map((item) => item.id),
    ...(primaryCourseId ? [primaryCourseId] : []),
  ]);
  const available = courses.filter((item) => !taken.has(item.id));

  const add = async () => {
    if (!selected) return;
    setError('');
    if (!studentId) {
      onStagedChange([...staged, selected]);
    } else {
      setSaving(true);
      try {
        await addStudentCourses(studentId, [selected.id]);
        await load();
        onAdded?.();
      } catch (saveError) {
        setError(messageOf(saveError));
      } finally {
        setSaving(false);
      }
    }
    setSelected(null);
    setFormKey((current) => current + 1);
  };

  const rows = [
    ...enrolled.map((item) => ({
      key: `e${item.enrollmentId}`,
      progress: progress.find((entry) => entry.courseId === item.courseId),
      courseName: item.courseName,
      categoryName: item.categoryName,
      levelName: item.levelName,
      modalityName: item.modalityName,
      durationMonths: item.durationMonths,
      monthlyFeeAmount: item.monthlyFeeAmount,
      monthlyFeeType: item.monthlyFeeType,
      enrollmentFeeAmount: item.enrollmentFeeAmount,
      enrollmentFeeType: item.enrollmentFeeType,
      manualFeeType: item.manualFeeType,
      manualFeeAmount: item.manualFeeAmount,
    })),
    ...staged.map((item) => ({
      key: `s${item.id}`,
      courseName: item.name,
      categoryName: item.categoryName,
      levelName: item.levelName,
      modalityName: item.modalityName,
      durationMonths: item.durationMonths,
      monthlyFeeAmount: item.monthlyFeeAmount,
      monthlyFeeType: item.monthlyFeeType,
      enrollmentFeeAmount: item.enrollmentFeeAmount,
      enrollmentFeeType: item.enrollmentFeeType,
      manualFeeType: item.manualFeeType,
      manualFeeAmount: item.manualFeeAmount,
      course: item,
    })),
  ];

  return (
    <Stack spacing={2}>
      {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
      <CourseSelector key={formKey} courses={available} onChange={setSelected} />
      <TextField
        fullWidth
        size="small"
        label="Duração"
        value={formatDuration(selected?.durationMonths)}
        disabled
      />
      <TextField
        fullWidth
        size="small"
        label="Mensalidade"
        value={formatMoney(selected?.monthlyFeeAmount)}
        disabled
      />
      <TextField
        fullWidth
        size="small"
        label="Tipo de Mensalidade"
        value={selected?.monthlyFeeType ?? ''}
        disabled
      />
      <TextField
        fullWidth
        size="small"
        label="Taxa de Inscrição"
        value={formatMoney(selected?.enrollmentFeeAmount)}
        disabled
      />
      <TextField
        fullWidth
        size="small"
        label="Tipo de Taxa de Inscrição"
        value={selected?.enrollmentFeeType ?? ''}
        disabled
      />
      <TextField
        fullWidth
        size="small"
        label="Tipo de Valor do Manual"
        value={selected?.manualFeeType ?? ''}
        disabled
      />
      <TextField
        fullWidth
        size="small"
        label="Valor do Manual"
        value={formatMoney(selected?.manualFeeAmount)}
        disabled
      />
      <div>
        <Button
          type="button"
          variant="outlined"
          startIcon={<Plus size={17} />}
          disabled={!selected || saving}
          onClick={add}
        >
          Inscrever em curso
        </Button>
      </div>
      {rows.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
        <Table size="small" aria-label="Cursos do estudante">
          <TableHead>
            <TableRow>
              <TableCell sx={noWrap}>Curso</TableCell>
              <TableCell sx={noWrap}>Categoria</TableCell>
              <TableCell sx={noWrap}>Nível</TableCell>
              <TableCell sx={noWrap}>Modalidade</TableCell>
              <TableCell sx={noWrap}>Progresso</TableCell>
              <TableCell sx={noWrap}>Duração</TableCell>
              <TableCell sx={noWrap}>Mensalidade</TableCell>
              <TableCell sx={noWrap}>Tipo de Mensalidade</TableCell>
              <TableCell sx={noWrap}>Taxa de Inscrição</TableCell>
              <TableCell sx={noWrap}>Tipo de Taxa de Inscrição</TableCell>
              <TableCell sx={noWrap}>Tipo de Valor do Manual</TableCell>
              <TableCell sx={noWrap}>Valor do Manual</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.key}>
                <TableCell sx={noWrap}>{displayText(row.courseName)}</TableCell>
                <TableCell sx={noWrap}>{displayText(row.categoryName)}</TableCell>
                <TableCell sx={noWrap}>{displayText(row.levelName)}</TableCell>
                <TableCell sx={noWrap}>{displayText(row.modalityName)}</TableCell>
                <TableCell sx={noWrap}>
                  {row.progress
                    ? <CourseProgressMini progress={row.progress} onOpen={setProgressOpen} />
                    : '—'}
                </TableCell>
                <TableCell sx={noWrap}>{formatDuration(row.durationMonths)}</TableCell>
                <TableCell sx={noWrap}>{formatMoney(row.monthlyFeeAmount)}</TableCell>
                <TableCell sx={noWrap}>{displayText(row.monthlyFeeType)}</TableCell>
                <TableCell sx={noWrap}>{formatMoney(row.enrollmentFeeAmount)}</TableCell>
                <TableCell sx={noWrap}>{displayText(row.enrollmentFeeType)}</TableCell>
                <TableCell sx={noWrap}>{displayText(row.manualFeeType)}</TableCell>
                <TableCell sx={noWrap}>{formatMoney(row.manualFeeAmount)}</TableCell>
                <TableCell align="right">
                  {row.course && (
                    <IconButton
                      type="button"
                      aria-label={`Remover ${row.courseName}`}
                      onClick={() => onStagedChange(staged.filter((item) => item.id !== row.course.id))}
                    >
                      <Trash2 size={17} />
                    </IconButton>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </div>
      )}
      <CourseProgressDialog progress={progressOpen} onClose={() => setProgressOpen(null)} />
    </Stack>
  );
}
