import { useEffect, useState } from 'react';
import { Alert, Button, TextField } from '@mui/material';
import SettingsFormDialog from '../../../components/SettingsFormDialog';
import SettingsValuesTable from '../../../components/SettingsValuesTable';
import { getWelcomeLetter, updateWelcomeLetter } from '../../../services/api';
import { createWelcomeLetter, DEFAULT_WELCOME_TEXTS } from '../../../utils/welcomeLetter';

const fields = [
  ['title', 'Título'],
  ['salutation', 'Saudação (antes do nome)'],
  ['body', 'Texto de boas-vindas'],
  ['accessTitle', 'Segundo título'],
  ['accessText', 'Texto de acesso ao portal'],
  ['passwordText', 'Texto sobre a palavra-passe'],
  ['signature', 'Assinatura'],
];

const sample = { code: 'CACOIN202601', name: 'Nome do Estudante', password: '840000000' };

const messageOf = (error) => (
  error.response?.data?.message || error.message || 'Não foi possível concluir a operação.'
);

/** Minha Escola › Relatórios › Welcome Letter: textos editáveis e pré-visualização. */
export default function WelcomeLetterManagement() {
  const [texts, setTexts] = useState(null);
  const [editing, setEditing] = useState(null);
  const [preview, setPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    getWelcomeLetter()
      .then((loaded) => setTexts(loaded.texts ?? {}))
      .catch((loadError) => setError(messageOf(loadError)));
  }, []);

  useEffect(() => {
    if (!texts) return undefined;
    let active = true;
    let url = '';
    createWelcomeLetter(sample, texts)
      .then((doc) => {
        if (!active) return;
        url = URL.createObjectURL(doc.output('blob'));
        setPreview(url);
      })
      .catch((previewError) => setError(messageOf(previewError)));
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [texts]);

  const save = async (next, message) => {
    setSaving(true);
    setError('');
    try {
      const saved = await updateWelcomeLetter(next);
      setTexts(saved.texts);
      setEditing(null);
      setNotice(message);
    } catch (saveError) {
      setError(messageOf(saveError));
    } finally {
      setSaving(false);
    }
  };

  const valueOf = (key) => texts?.[key] || DEFAULT_WELCOME_TEXTS[key];

  return (
    <section className="cacoin-course-page cacoin-settings-page">
      <header className="cacoin-page-heading">
        <div>
          <p className="cacoin-eyebrow">Minha Escola</p>
          <h1>Welcome Letter</h1>
        </div>
        <div className="cacoin-page-heading-actions">
          <Button disabled={!texts || saving} onClick={() => save({}, 'Textos do sistema repostos.')}>
            Repor textos do sistema
          </Button>
        </div>
      </header>
      {error && !editing && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}
      <SettingsValuesTable
        ariaLabel="Textos da Welcome Letter"
        columns={['Definição', 'Valor']}
        loading={!texts && !error}
        rows={texts ? fields.map(([key, label]) => ({
          key,
          label,
          cells: [label, valueOf(key)],
          onEdit: () => {
            setError('');
            setEditing({ key, label, value: valueOf(key) });
          },
        })) : []}
      />
      <SettingsFormDialog
        open={Boolean(editing)}
        title={editing?.label ?? ''}
        onClose={() => setEditing(null)}
        onSubmit={(event) => {
          event.preventDefault();
          save({ ...texts, [editing.key]: editing.value }, 'Welcome Letter guardada.');
        }}
        saving={saving}
        error={error}
      >
        <TextField
          fullWidth
          multiline
          minRows={3}
          size="small"
          label={editing?.label ?? ''}
          helperText="Pode usar {instituicao}, {estudante} e {portal}."
          value={editing?.value ?? ''}
          onChange={(event) => setEditing({ ...editing, value: event.target.value })}
          slotProps={{ htmlInput: { maxLength: 1500 } }}
        />
      </SettingsFormDialog>
      <section className="cacoin-settings-card" aria-label="Pré-visualização da Welcome Letter">
        <h2 className="cacoin-school-report-preview-title">Pré-visualização</h2>
        {preview ? (
          <iframe title="Pré-visualização" src={preview} style={{ width: '100%', height: '85vh', border: 0 }} />
        ) : <p>A carregar pré-visualização…</p>}
      </section>
    </section>
  );
}
