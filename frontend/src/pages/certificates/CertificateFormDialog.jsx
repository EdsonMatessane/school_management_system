import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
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
  TextField,
} from '@mui/material';
import { Plus, Trash2 } from 'lucide-react';
import {
  CERTIFICATE_DIRECTOR,
  DOCUMENT_LANGUAGES,
  certificateModelOf,
  certificateModels,
  durationText,
  initialCertificateContent,
  isDeclaration,
  isDiploma,
  periodText,
  todayIso,
} from '../../utils/certificateModels';
import CourseSelector from '../../components/CourseSelector';
import CertificatePreviewDialog from './CertificatePreviewDialog';
import {
  createCertificate,
  getCertificateCandidates,
  getCourses,
  updateCertificate,
} from '../../services/api';
import { errorMessage } from './certificateUtils';

const candidateLabel = (item) => `${item.studentCode} — ${item.studentName} (${item.courseName})`;

const emptyContent = () => initialCertificateContent();


/**
 * Gerar (ou editar) um certificado. Os dizeres (curso, duração, média, período) e a assinatura vêm
 * do sistema e não são editáveis: só a data de emissão e os dizeres da página 2 se alteram.
 */
export default function CertificateFormDialog({ open, certificate, onClose, onSaved }) {
  const editing = Boolean(certificate);
  const [tab, setTab] = useState(0);
  const [previewing, setPreviewing] = useState(false);
  const [choosingLanguage, setChoosingLanguage] = useState(false);
  const [language, setLanguage] = useState('');
  const [courses, setCourses] = useState([]);
  const [course, setCourse] = useState(null);
  const [model, setModel] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [candidate, setCandidate] = useState(null);
  const [content, setContent] = useState(emptyContent());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setCandidate(null);
    setTab(0);
    setCourse(null);
    setCandidates([]);
    setPreviewing(false);
    setChoosingLanguage(false);
    setLanguage(certificate ? certificate.content.language || 'pt' : '');
    if (certificate) {
      setModel(certificateModelOf(certificate.modelCode));
      setContent({ ...certificate.content, statements: [...(certificate.content.statements ?? [])] });
      return;
    }
    setModel(null);
    setContent(emptyContent());
    getCourses()
      .then(setCourses)
      .catch((loadError) => setError(errorMessage(loadError)));
  }, [open, certificate]);

  useEffect(() => {
    if (!open || editing || !model) return;
    setLoading(true);
    getCertificateCandidates(model.code)
      .then(setCandidates)
      .catch((loadError) => setError(errorMessage(loadError)))
      .finally(() => setLoading(false));
  }, [open, editing, model]);

  const courseCandidates = useMemo(
    () => candidates.filter((item) => course && item.courseId === course.id),
    [candidates, course],
  );

  const changeCourse = useCallback((next) => {
    setCourse(next);
    setModel(null);
    setLanguage('');
    setCandidate(null);
    setContent(emptyContent());
  }, []);

  const set = (field) => (event) => setContent((current) => ({
    ...current, [field]: event.target.value,
  }));

  const changeModel = (next) => {
    setModel(next);
    setCandidate(null);
    setContent(emptyContent());
    setLanguage('');
    // Primeiro escolhe-se a língua; só depois aparece a pré-visualização.
    if (next) setChoosingLanguage(true);
  };

  const chooseLanguage = (code) => {
    setLanguage(code);
    setChoosingLanguage(false);
    setPreviewing(true);
  };

  // Exemplo com o curso escolhido, só para pré-visualizar o desenho do modelo.
  const sample = useMemo(() => (model && course ? {
    modelCode: model.code,
    number: isDiploma(model) ? 'DH000001'
      : isDeclaration(model) ? `CACOIN-${todayIso().slice(0, 4)}-DEC0001` : `CACOIN${todayIso().slice(0, 4)}010001`,
    studentCode: 'CACOIN202601',
    studentName: 'Nome do Estudante',
    finalAverage: 15,
    content: {
      courseName: course.name ?? '',
      levelName: course.levelName || (model.examTable ? 'B1' : ''),
      period: model.examTable ? 'Fevereiro de 2026 a Julho de 2027' : 'Janeiro a Junho de 2026',
      durationMonths: model.examTable ? 18 : 6,
      examScores: model.examTable ? { ERD: 16, EWR: 15, EGR: 17, ELI: 16, ESP: 15 } : {},
      issueDate: todayIso(),
      statements: [],
      language,
    },
  } : null), [model, course, language]);

  const pick = (next) => {
    setCandidate(next);
    setContent(emptyContent());
  };

  const statements = content.statements ?? [];
  const changeStatement = (index, value) => setContent((current) => ({
    ...current,
    statements: current.statements.map((item, position) => (position === index ? value : item)),
  }));

  const average = useMemo(
    () => (editing ? certificate.finalAverage : candidate?.finalAverage),
    [editing, certificate, candidate],
  );

  // Dados fixos mostrados só para conferência (vêm da pauta e da inscrição).
  const fixed = useMemo(() => {
    if (editing) {
      return {
        course: certificate.content.courseName,
        duration: durationText(certificate.content.durationMonths),
        period: certificate.content.period,
      };
    }
    return {
      course: candidate?.courseName ?? '',
      duration: durationText(candidate?.durationMonths),
      period: candidate ? periodText(candidate.periodStart, candidate.periodEnd) : '',
    };
  }, [editing, certificate, candidate]);

  const submit = async (event) => {
    event.preventDefault();
    if (!editing && !candidate) {
      setError('Seleccione o estudante.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const saved = editing
        ? await updateCertificate(certificate.id, { ...content, language })
        : await createCertificate(isDiploma(model)
          ? {
            modelCode: model.code,
            studentId: candidate.studentId,
            courseId: candidate.courseId,
            content: { ...content, language },
          }
          : {
            pautaId: candidate.pautaId,
            modelCode: model.code,
            content: { ...content, language },
          });
      onSaved(saved, editing);
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  const fields = (
    <>
      {!isDiploma(model) && (
        <TextField label="Média final (pauta)" size="small" value={average ?? ''} disabled />
      )}
      <TextField label="Curso" size="small" value={fixed.course} disabled />
      <TextField label="Duração" size="small" value={fixed.duration} disabled />
      <TextField label="Período" size="small" value={fixed.period} disabled />
      <TextField label="Director Geral" size="small" value={CERTIFICATE_DIRECTOR} disabled />
      <TextField
        label="Data de emissão"
        size="small"
        type="date"
        value={content.issueDate}
        onChange={set('issueDate')}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      {model && !isDeclaration(model) && !isDiploma(model) && (
        <>
          {statements.map((statement, index) => (
            <Stack key={index} direction="row" spacing={1} alignItems="flex-start">
              <TextField
                label={`Dizer ${index + 1} (página 2)`}
                size="small"
                fullWidth
                multiline
                minRows={2}
                value={statement}
                onChange={(event) => changeStatement(index, event.target.value)}
              />
              <IconButton
                aria-label="Remover dizer"
                onClick={() => setContent((current) => ({
                  ...current,
                  statements: current.statements.filter((_, position) => position !== index),
                }))}
              >
                <Trash2 size={18} />
              </IconButton>
            </Stack>
          ))}
          <Button
            variant="outlined"
            size="small"
            startIcon={<Plus size={16} />}
            sx={{ alignSelf: 'flex-start' }}
            onClick={() => setContent((current) => ({
              ...current, statements: [...(current.statements ?? []), ''],
            }))}
          >
            Adicionar dizer
          </Button>
        </>
      )}
    </>
  );

  const lastTab = tab === 2;
  const nextDisabled = (tab === 0 && !course) || (tab === 1 && (!model || !language));

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} fullWidth maxWidth="sm">
      <form
        onSubmit={(event) => {
          if (!editing && !lastTab) {
            event.preventDefault();
            if (!nextDisabled) setTab(tab + 1);
            return;
          }
          submit(event);
        }}
      >
        <DialogTitle>{editing ? 'Editar certificado' : 'Gerar certificado'}</DialogTitle>
        <DialogContent>
          {!editing && (
            <Tabs value={tab} onChange={(_, next) => setTab(next)} variant="fullWidth">
              <Tab label="Curso" />
              <Tab label="Modelo" disabled={!course} />
              <Tab label="Estudante" disabled={!course || !model || !language} />
            </Tabs>
          )}
          <Stack spacing={1.5} sx={{ pt: 2 }}>
            {error && <Alert severity="error">{error}</Alert>}
            {editing ? (
              <>
                <TextField
                  label="Modelo"
                  size="small"
                  value={model?.name ?? ''}
                  disabled
                />
                <TextField
                  label="Estudante"
                  size="small"
                  value={`${certificate.studentCode} — ${certificate.studentName}`}
                  disabled
                />
                <TextField
                  select
                  label="Língua do documento"
                  size="small"
                  value={language}
                  onChange={(event) => setLanguage(event.target.value)}
                >
                  {DOCUMENT_LANGUAGES.map((item) => (
                    <MenuItem key={item.code} value={item.code}>{item.label}</MenuItem>
                  ))}
                </TextField>
                {fields}
              </>
            ) : (
              <>
                <Stack spacing={1.5} sx={{ display: tab === 0 ? 'flex' : 'none' }}>
                  <CourseSelector courses={courses} onChange={changeCourse} />
                </Stack>
                {tab === 1 && (
                  <>
                  <Autocomplete
                    options={certificateModels}
                    value={model}
                    onChange={(_, next) => changeModel(next)}
                    getOptionLabel={(item) => item.name}
                    isOptionEqualToValue={(option, value) => option.code === value.code}
                    renderInput={(params) => <TextField {...params} label="Modelo" size="small" />}
                  />
                  {model && (
                    <Button
                      size="small"
                      sx={{ alignSelf: 'flex-start' }}
                      onClick={() => setChoosingLanguage(true)}
                    >
                      Pré-visualizar
                    </Button>
                  )}
                  </>
                )}
                {tab === 2 && (
                  <>
                    <Autocomplete
                      options={courseCandidates}
                      value={candidate}
                      loading={loading}
                      onChange={(_, next) => pick(next)}
                      getOptionLabel={candidateLabel}
                      isOptionEqualToValue={(option, value) => (
                        option.studentId === value.studentId && option.courseId === value.courseId
                      )}
                      noOptionsText={isDiploma(model)
                        ? 'Sem estudantes inscritos neste curso'
                        : model?.examTable
                          ? 'Sem estudantes de Inglês por certificar com todas as notas de exame'
                          : 'Sem estudantes por certificar'}
                      renderInput={(params) => (
                        <TextField {...params} label="Estudante" size="small" />
                      )}
                    />
                    {fields}
                  </>
                )}
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>Cancelar</Button>
          {!editing && tab > 0 && (
            <Button onClick={() => setTab(tab - 1)} disabled={saving}>Anterior</Button>
          )}
          {!editing && !lastTab ? (
            <Button type="submit" variant="contained" disabled={nextDisabled}>Seguinte</Button>
          ) : (
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? 'A guardar…' : editing ? 'Guardar' : 'Gerar'}
            </Button>
          )}
        </DialogActions>
      </form>
      <Dialog open={choosingLanguage} onClose={() => setChoosingLanguage(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Em que língua pretende o documento?</DialogTitle>
        <DialogContent>
          <Stack direction="row" spacing={1.5} sx={{ pt: 1 }}>
            {DOCUMENT_LANGUAGES.map((item) => (
              <Button
                key={item.code}
                fullWidth
                variant={language === item.code ? 'contained' : 'outlined'}
                onClick={() => chooseLanguage(item.code)}
              >
                {item.label}
              </Button>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setChoosingLanguage(false)}>Cancelar</Button>
        </DialogActions>
      </Dialog>
      <CertificatePreviewDialog
        certificate={previewing ? sample : null}
        title={model?.name}
        hideDownload
        onClose={() => setPreviewing(false)}
      />
    </Dialog>
  );
}
