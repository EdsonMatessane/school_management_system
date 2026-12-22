import { useEffect, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { Download } from 'lucide-react';
import { downloadFile } from '../utils/dataExport';
import { createWelcomeLetter, welcomeLetterFileName } from '../utils/welcomeLetter';

/** Pré-visualização grande da Welcome Letter de quem acabou de ser inscrito. */
export default function WelcomeLetterDialog({ student, audience = 'STUDENT', onClose }) {
  const [file, setFile] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!student) return undefined;
    let active = true;
    let url = '';
    setFile(null);
    setFailed(false);
    createWelcomeLetter(student, undefined, audience)
      .then((doc) => {
        if (!active) return;
        const blob = doc.output('blob');
        url = URL.createObjectURL(blob);
        setFile({ blob, url });
      })
      .catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [student, audience]);

  return (
    <Dialog
      open={Boolean(student)}
      // Só fecha pelo botão: um clique fora não pode perder a carta.
      onClose={(_, reason) => { if (reason !== 'backdropClick') onClose(); }}
      fullWidth
      maxWidth="xl"
    >
      <DialogTitle>{student ? `Welcome Letter — ${student.code}` : ''}</DialogTitle>
      <DialogContent dividers sx={{ height: '82vh', p: 0 }}>
        {file ? (
          <iframe title="Welcome Letter" src={file.url} style={{ width: '100%', height: '100%', border: 0 }} />
        ) : (
          <p style={{ padding: 16 }}>
            {failed ? 'Não foi possível gerar a Welcome Letter.' : 'A carregar…'}
          </p>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Fechar</Button>
        <Button
          variant="contained"
          startIcon={<Download size={17} />}
          disabled={!file}
          onClick={() => downloadFile(file.blob, welcomeLetterFileName(student), 'application/pdf')}
        >
          Descarregar PDF
        </Button>
      </DialogActions>
    </Dialog>
  );
}
