import { useEffect, useState } from 'react';
import { getInstitutionProfile, getPublicReceiptVerification } from '../../services/api';
import { formatMoney as money } from '../../utils/money';

const css = `
.receipt-check{min-height:100vh;background:#f1f5f9;color:#0f172a;font-family:Roboto,Arial,sans-serif;display:flex;justify-content:center;align-items:flex-start;padding:16px;box-sizing:border-box}
.receipt-check section{width:100%;max-width:480px;background:#fff;border-radius:14px;box-shadow:0 4px 24px rgba(15,23,42,.12);padding:24px;box-sizing:border-box;display:flex;flex-direction:column;gap:14px}
.receipt-check header{text-align:center;display:flex;flex-direction:column;gap:4px;align-items:center;font-size:.9rem;color:#475569}
.receipt-check img{max-width:100px;max-height:100px;object-fit:contain}
.receipt-check h1{margin:6px 0 0;font-size:1.3rem;color:#1e3a8a}
.receipt-check h2{margin:0;text-align:center;font-size:1.1rem;color:#c8102e}
.receipt-check dl{margin:0;display:flex;flex-direction:column;gap:8px}
.receipt-check dl div{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid #e2e8f0;padding-bottom:6px}
.receipt-check dt{color:#475569}
.receipt-check dd{margin:0;font-weight:700;text-align:right}
.receipt-check p{margin:0;text-align:center}
`;

/** Página pública aberta pelo QR code dos recibos. */
export default function ReceiptVerificationPage({ code }) {
  const [institution, setInstitution] = useState({});
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    getInstitutionProfile()
      .then((loaded) => { if (mounted) setInstitution(loaded); })
      .catch(() => {});
    getPublicReceiptVerification(code)
      .then((loaded) => { if (mounted) setData(loaded); })
      .catch((loadError) => {
        if (mounted) setError(loadError.response?.data?.message || 'Não foi possível validar o recibo.');
      });
    return () => { mounted = false; };
  }, [code]);

  const rows = data ? [
    ['Recibo N.º', data.number],
    ['Tipo', data.type],
    ['Código', data.personCode],
    ['Nome', data.personName],
    ...(data.courseName ? [['Curso', data.courseName]] : []),
    ['Valor', money(data.amount)],
    ['Pago', money(data.paidAmount)],
    ['Estado', data.paid ? 'Pago' : 'Pendente'],
  ] : [];

  return (
    <main className="receipt-check">
      <style>{css}</style>
      <section>
        <header>
          {institution.logo && <img src={institution.logo} alt="Logótipo" />}
          <h1>{institution.name}</h1>
          {institution.nuit && <span>NUIT: {institution.nuit}</span>}
          {institution.address && <span>{institution.address}</span>}
          {institution.primaryPhone && <span>{institution.primaryPhone}</span>}
        </header>
        <h2>Validação de Recibo</h2>
        {error && <p role="alert">{error}</p>}
        {!error && !data && <p>A validar…</p>}
        {data && (
          <dl>
            {rows.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>
            ))}
          </dl>
        )}
      </section>
    </main>
  );
}
