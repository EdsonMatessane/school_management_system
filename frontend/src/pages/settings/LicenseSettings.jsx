import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, TableCell, TableRow } from '@mui/material';
import { Copy, KeyRound } from 'lucide-react';
import LicenseActivationDialog from '../../components/LicenseActivationDialog';
import StandardTable from '../../components/StandardTable';
import { getLicense, getLicenseHistory } from '../../services/api';
import { toDisplayDate } from '../../utils/date';
import { LICENSE_EVENT, licenseStateLabels } from '../../utils/license';

const columns = [
  { key: 'serial', label: 'N.º de série' },
  { key: 'activatedAt', label: 'Activada em' },
  { key: 'validUntil', label: 'Válida até' },
  { key: 'amount', label: 'Valor' },
];

const money = (value) => `${Number(value).toLocaleString('pt-PT')} MT`;

/** Configurações › Licença. */
export default function LicenseSettings() {
  const [license, setLicense] = useState(null);
  const [history, setHistory] = useState([]);
  const [activating, setActivating] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    Promise.all([getLicense(), getLicenseHistory()])
      .then(([status, entries]) => {
        setLicense(status.license);
        setHistory(entries);
      })
      .catch(() => setError('Não foi possível carregar a licença.'));
  }, []);

  useEffect(() => { load(); }, [load]);

  const copyRequest = async () => {
    const text = `Pedido de licença\nInstituição: ${license.institution ?? ''}\n`
      + `ID da instalação: ${license.installationId}`;
    try {
      await navigator.clipboard.writeText(text);
      setNotice('Pedido copiado. Envie-o ao fornecedor do sistema.');
    } catch {
      setNotice(text);
    }
  };

  const summary = license ? [
    ['Estado', licenseStateLabels[license.state]],
    ['Instituição', license.institution || '—'],
    ['Válida até', license.validUntil ? toDisplayDate(license.validUntil) : '—'],
    ['Dias restantes', license.daysLeft ?? '—'],
    ['Renovação anual', money(license.annualFee)],
    ['ID da instalação', license.installationId || '—'],
  ] : [];

  return (
    <section className="cacoin-course-page cacoin-settings-page">
      <header className="cacoin-page-heading">
        <div>
          <p className="cacoin-eyebrow">Configurações</p>
          <h1>Licença</h1>
        </div>
        <div className="cacoin-page-heading-actions">
          <Button startIcon={<Copy size={16} />} disabled={!license?.installationId} onClick={copyRequest}>
            Copiar pedido
          </Button>
          <Button variant="contained" startIcon={<KeyRound size={16} />} onClick={() => setActivating(true)}>
            Introduzir licença
          </Button>
        </div>
      </header>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}
      <section className="cacoin-settings-card">
        <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, margin: 0 }}>
          {summary.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd style={{ margin: 0, fontWeight: 700, fontSize: 18 }}>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <StandardTable
        ariaLabel="Histórico de licenças"
        columns={columns}
        rows={history}
        emptyMessage="Ainda não existem licenças activadas."
        renderRow={(row, rowNumber) => (
          <TableRow key={row.id} hover>
            <TableCell>{rowNumber}</TableCell>
            <TableCell>{row.serial}</TableCell>
            <TableCell>{toDisplayDate(String(row.activatedAt).slice(0, 10))}</TableCell>
            <TableCell>{toDisplayDate(row.validUntil)}</TableCell>
            <TableCell>{money(row.amount)}</TableCell>
          </TableRow>
        )}
      />
      <LicenseActivationDialog
        open={activating}
        onClose={() => setActivating(false)}
        onActivated={() => {
          setActivating(false);
          setNotice('Licença activada.');
          load();
          window.dispatchEvent(new Event(LICENSE_EVENT));
        }}
      />
    </section>
  );
}
