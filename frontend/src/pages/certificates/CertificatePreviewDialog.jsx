import { useEffect, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { Download } from 'lucide-react';
import { certificatePreviewUrl, downloadCertificatePdf } from '../../utils/certificatePdf';
import { loadCertificateInstitution } from './certificateUtils';

/** Pré-visualiza o certificado (2 páginas) e permite descarregar o PDF. */
export default function CertificatePreviewDialog({
  certificate, onClose, title, hideDownload = false,
}) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const [institution, setInstitution] = useState(null);

  useEffect(() => {
    if (!certificate) return undefined;
    let active = true;
    let created = '';
    setUrl('');
    setFailed(false);
    loadCertificateInstitution()
      .then((loaded) => {
        if (!active) return;
        setInstitution(loaded);
        created = certificatePreviewUrl(certificate, loaded);
        setUrl(created);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
    // só recarrega quando muda o certificado
  }, [certificate]);

  return (
    <Dialog open={Boolean(certificate)} onClose={onClose} fullWidth maxWidth="xl">
      <DialogTitle>{title ?? certificate?.number}</DialogTitle>
      <DialogContent dividers sx={{ height: '82vh', p: 0 }}>
        {url ? (
          <iframe title="Certificado" src={url} style={{ width: '100%', height: '100%', border: 0 }} />
        ) : (
          <p style={{ padding: 16 }}>
            {failed ? 'Não foi possível gerar o certificado.' : 'A carregar…'}
          </p>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Fechar</Button>
        {!hideDownload && (
          <Button
            variant="contained"
            startIcon={<Download size={17} />}
            disabled={!institution}
            onClick={() => downloadCertificatePdf(certificate, institution)}
          >
            Descarregar PDF
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
