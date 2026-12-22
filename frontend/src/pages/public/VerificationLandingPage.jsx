import { useEffect, useState } from 'react';
import {
  getInstitutionProfile,
  getPublicCertificateVerification,
  getPublicDeclarationVerification,
} from '../../services/api';
import { CERTIFICATE_DIRECTOR, durationText } from '../../utils/certificateModels';

const css = `
.verify-landing{min-height:100vh;background:#f1f5f9;color:#0f172a;font-family:Roboto,Arial,sans-serif;display:flex;justify-content:center;padding:16px;box-sizing:border-box}
.verify-sheet{width:100%;max-width:560px;background:#fff;border-radius:14px;box-shadow:0 4px 24px rgba(15,23,42,.12);padding:28px 24px;box-sizing:border-box;display:flex;flex-direction:column;gap:20px}
.verify-head{text-align:center;display:flex;flex-direction:column;gap:4px;align-items:center}
.verify-head img{max-width:120px;max-height:120px;object-fit:contain}
.verify-head h1{margin:8px 0 0;font-size:1.4rem;color:#1e3a8a}
.verify-head p{margin:0;font-size:.92rem;color:#475569}
.verify-head .verify-motto{font-style:italic}
.verify-sheet hr{border:0;border-top:1px solid #e2e8f0;width:100%;margin:0}
.verify-title{margin:0;text-align:center;font-size:1.05rem;color:#1e3a8a}
.verify-name{margin:0;text-align:center;font-size:1.2rem;font-weight:700;text-transform:uppercase}
.verify-sheet h2{margin:0 0 10px;font-size:1rem;color:#c8102e;letter-spacing:.04em}
.verify-sheet dl{margin:0;display:flex;flex-direction:column;gap:6px}
.verify-sheet dl div{display:flex;flex-wrap:wrap;gap:6px}
.verify-sheet dt{color:#475569}
.verify-sheet dd{margin:0;font-weight:700}
.verify-text{margin:0;line-height:1.55;text-align:justify}
.verify-motto-end{text-align:center;font-style:italic;color:#1e3a8a;margin:0}
.verify-sign{text-align:center;display:flex;flex-direction:column;align-items:center;gap:4px}
.verify-sign strong{font-weight:700}
.verify-sign span{display:block;width:220px;border-top:1px solid #0f172a;padding-top:4px}
.verify-button{display:block;text-align:center;background:#c8102e;color:#fff;text-decoration:none;font-weight:700;padding:12px;border-radius:8px}
.verify-foot{text-align:center;font-size:.82rem;color:#64748b;display:flex;flex-direction:column;gap:4px}
.verify-error{text-align:center;color:#b91c1c}
.verify-loading{text-align:center;color:#64748b}
`;

const normalizeUrl = (website) => (/^https?:\/\//i.test(website) ? website : `https://${website}`);

// «2026/04» (ano/mês), como no resto do sistema.
const yearMonth = (date) => (date ? `${date.slice(0, 4)}/${date.slice(5, 7)}` : '');

const classificationText = (value) => (
  value == null ? '' : `${value} ${Number(value) === 1 ? 'valor' : 'valores'}`
);

const orDash = (value) => (value ? value : '—');

/**
 * Página pública aberta pelo QR code dos certificados (pelo número do certificado) e das
 * declarações (pelo código do estudante): confirma a credibilidade da informação do estudante.
 */
export default function VerificationLandingPage({ type, code }) {
  const [institution, setInstitution] = useState({});
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    getInstitutionProfile().then((loaded) => {
      if (mounted) setInstitution(loaded);
    }).catch(() => {});
    (type === 'certificate'
      ? getPublicCertificateVerification(code)
      : getPublicDeclarationVerification(code))
      .then((loaded) => {
        if (mounted) setData(loaded);
      })
      .catch((loadError) => {
        if (mounted) {
          setError(loadError.response?.data?.message || 'Não foi possível validar a informação.');
        }
      });
    return () => {
      mounted = false;
    };
  }, [type, code]);

  const classification = data ? classificationText(data.classification) : '';

  return (
    <main className="verify-landing">
      <style>{css}</style>
      <div className="verify-sheet">
        <header className="verify-head">
          {institution.logo && <img src={institution.logo} alt="Logótipo" />}
          <h1>{institution.name}</h1>
          {institution.slogan && <p className="verify-motto">{institution.slogan}</p>}
          {institution.address && <p>{institution.address}</p>}
          {institution.primaryPhone && <p>{institution.primaryPhone}</p>}
          {institution.website && <p>{institution.website}</p>}
        </header>
        <hr />
        <h2 className="verify-title">Consulta da credibilidade da informação do estudante</h2>
        {error && <p className="verify-error">{error}</p>}
        {!error && !data && <p className="verify-loading">A validar…</p>}
        {data && (
          <>
            {data.kind === 'DIPLOMA' && (
              <p className="verify-title">Diploma de Honra N.º {data.certificateNumber}</p>
            )}
            <p className="verify-name">{data.studentName}</p>
            <section>
              <h2>INFORMAÇÃO DO ESTUDANTE</h2>
              <dl>
                <div><dt>Código do estudante:</dt><dd>{orDash(data.studentCode)}</dd></div>
                <div><dt>Nome:</dt><dd>{orDash(data.studentName)}</dd></div>
                <div><dt>Curso:</dt><dd>{orDash(data.courseName)}</dd></div>
                <div><dt>Categoria:</dt><dd>{orDash(data.categoryName)}</dd></div>
                <div><dt>Nível:</dt><dd>{orDash(data.levelName)}</dd></div>
                <div><dt>Modalidade:</dt><dd>{orDash(data.modalityName)}</dd></div>
                <div><dt>Duração:</dt><dd>{orDash(durationText(data.durationMonths))}</dd></div>
                <div><dt>Ano/Mês de ingresso:</dt><dd>{orDash(yearMonth(data.startDate))}</dd></div>
                <div><dt>Ano/Mês de término:</dt><dd>{orDash(yearMonth(data.endDate))}</dd></div>
                {data.kind !== 'DIPLOMA' && (
                  <div><dt>Classificação:</dt><dd>{orDash(classification)}</dd></div>
                )}
              </dl>
            </section>
            <p className="verify-text">
              Esta informação confirma que o estudante em causa, <strong>{data.studentName}</strong>
              {' '}com o código único identificador <strong>{data.studentCode}</strong> passou pela{' '}
              <strong>{institution.name}</strong>
              {classification ? <> com a classificação <strong>{classification}</strong></> : null}
              , para questão de verificação, pode entrar em contacto com a instituição através dos
              contactos acima citados, citando o código do estudante, a nossa direcção fará a devida
              validação.
            </p>
          </>
        )}
        <hr />
        {institution.slogan && <p className="verify-motto-end">{institution.slogan}</p>}
        <div className="verify-sign">
          <strong>Director Geral</strong>
          <span>({CERTIFICATE_DIRECTOR})</span>
        </div>
        {institution.website && (
          <a
            className="verify-button"
            href={normalizeUrl(institution.website)}
            target="_blank"
            rel="noreferrer"
          >
            Visite Nosso Website
          </a>
        )}
        <footer className="verify-foot">
          <span>
            {institution.name} © {new Date().getFullYear()}. Todos os direitos reservados.
          </span>
          <hr />
          <span>Developed by Matessane</span>
        </footer>
      </div>
    </main>
  );
}
