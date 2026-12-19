import { useEffect, useState } from 'react';
import { getInstitutionProfile, getPublicStaffCard, getPublicStudentCard } from '../../services/api';
import { displayText } from '../../utils/displayText';

const DIRECTOR = 'Etelvino J. Dgedge';

const css = `
.card-landing{min-height:100vh;background:#f1f5f9;color:#0f172a;font-family:Roboto,Arial,sans-serif;display:flex;justify-content:center;padding:16px;box-sizing:border-box}
.card-landing-sheet{width:100%;max-width:520px;background:#fff;border-radius:14px;box-shadow:0 4px 24px rgba(15,23,42,.12);padding:28px 24px;box-sizing:border-box;display:flex;flex-direction:column;gap:20px}
.card-landing-head{text-align:center;display:flex;flex-direction:column;gap:4px;align-items:center}
.card-landing-head img{max-width:120px;max-height:120px;object-fit:contain}
.card-landing-head h1{margin:8px 0 0;font-size:1.4rem;color:#1e3a8a}
.card-landing-head p{margin:0;font-size:.92rem;color:#475569}
.card-landing hr{border:0;border-top:1px solid #e2e8f0;width:100%;margin:0}
.card-landing h2{margin:0 0 10px;font-size:1rem;color:#c8102e;letter-spacing:.04em}
.card-landing dl{margin:0;display:flex;flex-direction:column;gap:6px}
.card-landing dl div{display:flex;flex-wrap:wrap;gap:6px}
.card-landing dt{color:#475569}
.card-landing dd{margin:0;font-weight:700}
.card-landing-slogan{text-align:center;font-style:italic;color:#1e3a8a}
.card-landing-sign{text-align:center;display:flex;flex-direction:column;align-items:center;gap:4px}
.card-landing-sign span{display:block;width:220px;border-top:1px solid #0f172a;padding-top:4px}
.card-landing-button{display:block;text-align:center;background:#c8102e;color:#fff;text-decoration:none;font-weight:700;padding:12px;border-radius:8px}
.card-landing-foot{text-align:center;font-size:.82rem;color:#64748b;display:flex;flex-direction:column;gap:4px}
.card-landing-error{text-align:center;color:#b91c1c}
`;

const bold = (value) => <dd>{value ? displayText(value) : '—'}</dd>;

const normalizeUrl = (website) => (/^https?:\/\//i.test(website) ? website : `https://${website}`);

const enrollmentPeriod = (date) => (date ? `${date.slice(0, 4)}/${date.slice(5, 7)}` : '');

export default function CardLandingPage({ type, code }) {
  const [institution, setInstitution] = useState({});
  const [card, setCard] = useState(null);
  const [error, setError] = useState('');
  const student = type === 'student';

  useEffect(() => {
    let mounted = true;
    getInstitutionProfile().then((loaded) => {
      if (mounted) setInstitution(loaded);
    }).catch(() => {});
    (student ? getPublicStudentCard(code) : getPublicStaffCard(code))
      .then((loaded) => {
        if (mounted) setCard(loaded);
      })
      .catch((loadError) => {
        if (mounted) {
          setError(loadError.response?.data?.message || 'Não foi possível validar o cartão.');
        }
      });
    return () => {
      mounted = false;
    };
  }, [student, code]);

  return (
    <main className="card-landing">
      <style>{css}</style>
      <div className="card-landing-sheet">
        <header className="card-landing-head">
          {institution.logo && <img src={institution.logo} alt="Logótipo" />}
          <h1>{institution.name}</h1>
          {institution.slogan && <p>{institution.slogan}</p>}
          {institution.address && <p>{institution.address}</p>}
          {institution.primaryPhone && <p>{institution.primaryPhone}</p>}
          {institution.website && <p>{institution.website}</p>}
        </header>
        <hr />
        {error && <p className="card-landing-error">{error}</p>}
        {card && student && (
          <section>
            <h2>INFORMAÇÃO DO ESTUDANTE</h2>
            <dl>
              <div><dt>Código do Estudante:</dt>{bold(card.code)}</div>
              <div><dt>Nome:</dt>{bold(card.name)}</div>
              <div><dt>Curso:</dt>{bold(card.courseName)}</div>
              <div><dt>Categoria:</dt>{bold(card.categoryName)}</div>
              <div><dt>Nível:</dt>{bold(card.levelName)}</div>
              <div><dt>Modalidade:</dt>{bold(card.modalityName)}</div>
              <div>
                <dt>Duração:</dt>
                {bold(card.durationMonths ? `${card.durationMonths} meses` : '')}
              </div>
              <div>
                <dt>Ano/Mês de ingresso:</dt>
                {bold(enrollmentPeriod(card.enrollmentDate))}
              </div>
            </dl>
          </section>
        )}
        {card && !student && (
          <section>
            <h2>INFORMAÇÃO DO FUNCIONÁRIO</h2>
            <dl>
              <div><dt>Código do Funcionário:</dt>{bold(card.code)}</div>
              <div><dt>Nome:</dt>{bold(card.name)}</div>
              <div><dt>Cargo:</dt>{bold(card.positionName)}</div>
              <div><dt>Contacto:</dt>{bold(card.phone)}</div>
            </dl>
          </section>
        )}
        <hr />
        {institution.slogan && <p className="card-landing-slogan">{institution.slogan}</p>}
        <div className="card-landing-sign">
          <strong>Director Geral</strong>
          <span>({DIRECTOR})</span>
        </div>
        {institution.website && (
          <a
            className="card-landing-button"
            href={normalizeUrl(institution.website)}
            target="_blank"
            rel="noreferrer"
          >
            Visite Nosso Website
          </a>
        )}
        <footer className="card-landing-foot">
          <span>
            {institution.name} © {new Date().getFullYear()}.
            Todos os direitos reservados.
          </span>
          <span>Developed by Matessane</span>
        </footer>
      </div>
    </main>
  );
}
