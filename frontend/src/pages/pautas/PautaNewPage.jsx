import { systemDate } from '../../utils/systemDate';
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
import CourseSelector from '../../components/CourseSelector';
import GradeModelDialog from '../../components/GradeModelDialog';
import {
  createPauta,
  getCourses,
  getPautaPreview,
  getStudents,
} from '../../services/api';
import { displayText } from '../../utils/displayText';
import { useGradeModels } from '../../utils/gradeModels';
import { errorMessage, formatGrade, resultLabels, statusLabel } from './pautaUtils';

const studentName = (student) =>
  [student.firstName, student.surname].filter(Boolean).join(' ');
const readOnly = { input: { readOnly: true } };

export default function PautaNewPage() {
  const year = systemDate().getFullYear();
  const { models, loading: modelsLoading, error: modelsError } = useGradeModels();
  const [model, setModel] = useState(null);
  const [modelOpen, setModelOpen] = useState(true);
  const [blocked, setBlocked] = useState(null);
  const [courses, setCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [course, setCourse] = useState(null);
  const [student, setStudent] = useState(null);
  const [codeInput, setCodeInput] = useState('');
  const [preview, setPreview] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let mounted = true;
    Promise.all([getCourses(), getStudents()])
      .then(([loadedCourses, loadedStudents]) => {
        if (!mounted) return;
        setCourses(loadedCourses.filter((item) => item.active));
        setStudents(loadedStudents.filter((item) => item.active));
      })
      .catch((loadError) => {
        if (mounted) setError(errorMessage(loadError));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const classStudents = course
    ? students.filter((item) => String(item.courseId) === String(course.id))
    : [];

  const studentId = student?.id ?? null;
  const modelCode = model?.code ?? null;
  const courseId = course?.id ?? null;
  useEffect(() => {
    let mounted = true;
    if (!studentId || !modelCode) {
      setPreview(null);
      return () => {
        mounted = false;
      };
    }
    getPautaPreview(studentId, year, modelCode, courseId)
      .then((loaded) => {
        if (mounted) setPreview(loaded);
      })
      .catch((loadError) => {
        if (mounted) setError(errorMessage(loadError));
      });
    return () => {
      mounted = false;
    };
  }, [studentId, year, modelCode, courseId]);

  const changeCourse = (selected) => {
    setCourse(selected);
    setStudent(null);
    setCodeInput('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!student || !preview || (!preview.complete && !hasBlockers)) {
      setError('Seleccione um estudante com todas as notas lançadas.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const created = await createPauta({ studentId: student.id, year, model: model.code, courseId });
      setNotice(created.status === 'DRAFT'
        ? `Pauta ${created.modelName} ${year} registada para ${created.studentCode}: ${resultLabels[created.result]}. Conclua a pauta em Pautas: depois de concluída, passa para aprovação do administrador.`
        : `Pauta ${created.modelName} ${year} lançada para ${created.studentCode}: ${resultLabels[created.result]}.`);
      setCourse(null);
      setStudent(null);
      setCodeInput('');
      setPreview(null);
      setFormKey((current) => current + 1);
    } catch (saveError) {
      if (String(errorMessage(saveError)).startsWith('BLOQUEADA')) {
        setBlocked(preview);
      } else {
        setError(errorMessage(saveError));
      }
    } finally {
      setSaving(false);
    }
  };

  const hasBlockers = preview?.unpaidMonthly?.length > 0 || preview?.unjustifiedAbsences > 0;
  const fieldsByCode = Object.fromEntries((preview?.fields ?? []).map((field) => [field.code, field]));
  const fieldValue = (column) => {
    const field = fieldsByCode[column.code];
    if (!field) return '';
    return field.kind === 'STATUS' ? statusLabel(field.text) : formatGrade(field.value);
  };

  return (
    <section className="cacoin-course-page">
      <header className="cacoin-page-heading">
        <div>
          <p className="cacoin-eyebrow">Estudantes</p>
          <h1>Nova Pauta</h1>
        </div>
      </header>
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {preview && !preview.complete && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Notas incompletas: falta {preview.missing.join(', ')}.
        </Alert>
      )}
      <form className="cacoin-test-registration-form" onSubmit={submit}>
        <TextField
          size="small"
          label="Modelo"
          value={model?.name ?? ''}
          onClick={() => setModelOpen(true)}
          slotProps={readOnly}
          sx={{ cursor: 'pointer' }}
        />
        <CourseSelector key={formKey} courses={courses} onChange={changeCourse} />
        <Autocomplete
          options={classStudents}
          value={student}
          inputValue={codeInput}
          onChange={(_, selected) => {
            setStudent(selected);
            setCodeInput(selected?.studentCode ?? '');
          }}
          onInputChange={(_, text, reason) => {
            setCodeInput(text);
            if (reason === 'input') {
              setStudent(classStudents.find((item) => item.studentCode === text) ?? null);
            }
          }}
          getOptionLabel={(item) => item.studentCode}
          isOptionEqualToValue={(option, selected) => option.id === selected.id}
          disabled={!course}
          renderInput={(params) => (
            <TextField {...params} required label="Código do Estudante" size="small" />
          )}
        />
        <TextField
          size="small"
          label="Nome"
          value={student ? displayText(studentName(student)) : ''}
          slotProps={readOnly}
        />
        {(model?.columns ?? []).map((column) => (
          <TextField
            key={column.code}
            size="small"
            label={column.label}
            value={fieldValue(column)}
            slotProps={readOnly}
          />
        ))}
        <div className="cacoin-test-registration-actions">
          <Button
            type="submit"
            variant="contained"
            disabled={saving || loading || !model || !preview || (!preview.complete && !hasBlockers)}
          >
            {saving ? 'A lançar…' : 'Lançar pauta'}
          </Button>
        </div>
      </form>
      <Dialog open={Boolean(blocked)} onClose={() => setBlocked(null)} fullWidth maxWidth="sm">
        <DialogTitle>Não é possível gerar a pauta</DialogTitle>
        <DialogContent>
          <p>
            A pauta de {blocked?.studentCode} — {displayText(blocked?.studentName)} não pode ser
            gerada enquanto existirem as pendências abaixo. O estudante foi notificado.
          </p>
          {blocked?.unpaidMonthly?.length > 0 && (
            <>
              <strong>Mensalidades por pagar</strong>
              <ul>
                {blocked.unpaidMonthly.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </>
          )}
          {blocked?.unjustifiedAbsences > 0 && (
            <p>
              <strong>Faltas não justificadas: </strong>
              {blocked.unjustifiedAbsences}
            </p>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBlocked(null)}>Fechar</Button>
        </DialogActions>
      </Dialog>
      <GradeModelDialog
        open={modelOpen}
        models={models}
        loading={modelsLoading}
        error={modelsError}
        selected={model}
        onSelect={(selected) => {
          setModel(selected);
          setPreview(null);
          setModelOpen(false);
        }}
        onClose={() => setModelOpen(false)}
      />
    </section>
  );
}
