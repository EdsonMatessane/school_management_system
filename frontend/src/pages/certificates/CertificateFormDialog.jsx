import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
} from '@mui/material';
import { Plus, Trash2 } from 'lucide-react';
import {
  CERTIFICATE_DIRECTOR,
  certificateModelOf,
  certificateModels,
  durationText,
  initialCertificateContent,
  isDeclaration,
  periodText,
} from '../../utils/certificateModels';
import { createCertificate, getCertificateCandidates, updateCertificate } from '../../services/api';
import { errorMessage } from './certificateUtils';

const candidateLabel = (item) => `${item.studentCode} — ${item.studentName} (${item.courseName})`;

const emptyContent = () => initialCertificateContent();

/**
 * Gerar (ou editar) um certificado. Os dizeres (curso, duração, média, período) e a assinatura vêm
 * do sistema e não são editáveis: só a data de emissão e os dizeres da página 2 se alteram.
 */
export default function CertificateFormDialog({ open, certificate, onClose, onSaved }) {
  const editing = Boolean(certificate);
  const [model, setModel] = useState(certificateModels[0]);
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
    if (certificate) {
      setModel(certificateModelOf(certificate.modelCode));
      setContent({ ...certificate.content, statements: [...(certificate.content.statements ?? [])] });
      return;
    }
    setModel(certificateModels[0]);
    setContent(emptyContent());
  }, [open, certificate]);

  useEffect(() => {
    if (!open || editing) return;
    setLoading(true);
    getCertificateCandidates(model.code)
      .then(setCandidates)
      .catch((loadError) => setError(errorMessage(loadError)))
      .finally(() => setLoading(false));
  }, [open, editing, model]);

  const set = (field) => (event) => setContent((current) => ({
    ...current, [field]: event.target.value,
  }));

  const changeModel = (next) => {
    if (!next) return;
    setModel(next);
    setCandidate(null);
    setContent(emptyContent());
  };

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
        ? await updateCertificate(certificate.id, content)
        : await createCertificate({ pautaId: candidate.pautaId, modelCode: model.code, content });
      onSaved(saved, editing);
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} fullWidth maxWidth="sm">
      <form onSubmit={submit}>
        <DialogTitle>{editing ? 'Editar certificado' : 'Gerar certificado'}</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <Autocomplete
              options={certificateModels}
              value={model}
              disabled={editing}
              disableClearable
              onChange={(_, next) => changeModel(next)}
              getOptionLabel={(item) => item.name}
              isOptionEqualToValue={(option, value) => option.code === value.code}
              renderInput={(params) => <TextField {...params} label="Modelo" size="small" />}
            />
            {editing ? (
              <TextField
                label="Estudante"
                size="small"
                value={`${certificate.studentCode} — ${certificate.studentName}`}
                disabled
              />
            ) : (
              <Autocomplete
                options={candidates}
                value={candidate}
                loading={loading}
                onChange={(_, next) => pick(next)}
                getOptionLabel={candidateLabel}
                isOptionEqualToValue={(option, value) => option.pautaId === value.pautaId}
                noOptionsText="Sem estudantes aprovados por certificar"
                renderInput={(params) => <TextField {...params} label="Estudante" size="small" />}
              />
            )}
            <TextField
              label="Média final (pauta)"
              size="small"
              value={average ?? ''}
              disabled
            />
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
            {!isDeclaration(model) && (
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
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? 'A guardar…' : editing ? 'Guardar' : 'Gerar'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
