import { useEffect, useState } from 'react';
import { Award, PartyPopper, ScrollText, Sparkles, Trophy } from 'lucide-react';
import { usePortal } from './portalSource';
import { formatDateTime } from '../../utils/date';
import { displayText } from '../../utils/displayText';
import Celebration from './Celebration';
import { usePortalData } from './portalUtils';

const MOTTO = 'Quem Investe No Conhecimento, Investe No Futuro';

export default function PortalAchievements({ seen, onSeen }) {
  const { source } = usePortal();
  const { data, loading, error } = usePortalData(source.achievements);
  const [burst, setBurst] = useState(0);
  const [fresh, setFresh] = useState(() => new Set());

  useEffect(() => {
    if (!data?.items.length) return;
    setFresh(new Set(data.items.filter((item) => !seen.has(item.id)).map((item) => item.id)));
    onSeen(data.items.map((item) => item.id));
    setBurst((current) => current + 1);
    // a festa e o «Novo» só dependem do que chegou do servidor
  }, [data]);

  if (loading && !data) return <p className="portal-loading">A carregar…</p>;
  if (error) return <p className="portal-error">{error}</p>;

  const items = data.items;

  return (
    <>
      <Celebration burstKey={burst} />

      <section className="portal-achievements-hero">
        <div className="portal-achievements-trophy" aria-hidden="true">
          <Trophy size={54} strokeWidth={1.5} />
        </div>
        <div className="portal-achievements-title">
          <h1>Achievements</h1>
          <span className="portal-achievements-count">
            <Sparkles size={15} aria-hidden="true" />
            {items.length === 1 ? '1 conquista' : `${items.length} conquistas`}
          </span>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            className="portal-achievements-party"
            onClick={() => setBurst((current) => current + 1)}
          >
            <PartyPopper size={18} aria-hidden="true" />
            Celebrar
          </button>
        )}
      </section>

      {items.length === 0 ? (
        <section className="portal-card portal-achievements-empty">
          <Trophy size={46} strokeWidth={1.3} aria-hidden="true" />
          <p>Ainda não tem conquistas disponíveis.</p>
        </section>
      ) : (
        <>
          <div className="portal-achievements-grid">
            {items.map((item, index) => {
              const kind = item.declaration ? 'Declaração'
                : item.modelName?.startsWith('Diploma') ? 'Diploma' : 'Certificado';
              const Icon = item.declaration ? ScrollText : Award;
              return (
                <article
                  key={item.id}
                  className={`portal-achievement${fresh.has(item.id) ? ' is-new' : ''}`}
                  style={{ animationDelay: `${index * 120}ms` }}
                >
                  <div className="portal-achievement-ribbon">
                    <Icon size={26} strokeWidth={1.6} aria-hidden="true" />
                  </div>
                  <div className="portal-achievement-body">
                    <div className="portal-achievement-tags">
                      <span className="portal-achievement-kind">{kind}</span>
                      {fresh.has(item.id) && <span className="portal-achievement-new">Novo</span>}
                      <span className={`portal-achievement-state${item.deliveredAt ? ' done' : ''}`}>
                        {item.deliveredAt ? 'Entregue' : 'Disponível na secretaria'}
                      </span>
                    </div>
                    <h2>{displayText(item.modelName)}</h2>
                    <p className="portal-achievement-meta">
                      {[displayText(item.courseName), item.number].filter(Boolean).join(' · ')}
                      {' · '}
                      {formatDateTime(item.printedAt)}
                    </p>
                    <p className="portal-achievement-message">
                      Caro estudante, {item.declaration ? 'a sua' : 'o seu'}{' '}
                      <strong>{kind}</strong> encontra-se disponível, dirija-se ou contacte a
                      secretaria para mais detalhes.
                    </p>
                  </div>
                </article>
              );
            })}
          </div>

          <section className="portal-achievements-thanks">
            <p>
              A <strong>Cacoin Training Center</strong>, agradece pela confiança depositada,
              espera que tenha conseguido alcançar os seus objectivos e que use-a como
              referência ao seu caminho em diante, <strong>{MOTTO}</strong>.
            </p>
          </section>
        </>
      )}
    </>
  );
}
