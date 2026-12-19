import { getLookupAcademics } from '../../services/api';
import PautaTables, { latestPautaStats } from '../portal/PautaTables';
import { useLookupData } from './lookupUtils';

export default function LookupPautas({ code }) {
  const { data, loading, error } = useLookupData(getLookupAcademics, code);

  if (loading) return <p className="portal-loading">A carregar…</p>;
  if (error) return <p className="portal-error">{error}</p>;

  return (
    <>
      <div className="portal-heading">
        <h1>Pautas</h1>
      </div>

      <div className="portal-stats">
        {latestPautaStats(data.pautas).map(([label, value]) => (
          <div className="portal-stat" key={label}>
            <div>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          </div>
        ))}
      </div>

      <PautaTables pautas={data.pautas} />
    </>
  );
}
