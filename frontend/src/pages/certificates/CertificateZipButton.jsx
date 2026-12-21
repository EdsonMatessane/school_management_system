import { useState } from 'react';
import { CircularProgress, IconButton, Tooltip } from '@mui/material';
import { Download } from 'lucide-react';
import { buildCertificatePdf, certificateFileName } from '../../utils/certificatePdf';
import { downloadFile } from '../../utils/dataExport';
import { createZip } from '../../utils/zipFile';
import { loadCertificateInstitution } from './certificateUtils';

/** Descarrega, num ZIP, os PDFs de todos os certificados/declarações da lista mostrada. */
export default function CertificateZipButton({ rows, zipName, onError }) {
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      const institution = await loadCertificateInstitution();
      const used = new Set();
      const files = rows.map((row) => {
        let name = certificateFileName(row);
        if (used.has(name)) name = name.replace(/\.pdf$/, ` (${row.id}).pdf`);
        used.add(name);
        return { name, data: new Uint8Array(buildCertificatePdf(row, institution).output('arraybuffer')) };
      });
      downloadFile(createZip(files), zipName, 'application/zip');
    } catch (error) {
      onError?.(error.message || 'Não foi possível gerar o ficheiro zip.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Tooltip title="Descarregar zip">
      <span>
        <IconButton
          aria-label="Descarregar zip"
          disabled={busy || rows.length === 0}
          onClick={download}
        >
          {busy ? <CircularProgress size={20} /> : <Download size={20} />}
        </IconButton>
      </span>
    </Tooltip>
  );
}
