import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button } from '@mui/material';
import { RefreshCw } from 'lucide-react';
import { getStudentApplications } from '../../services/api';
import { BarChart, LineChart, PieChart } from '../dashboard/DashboardCharts';

const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const monthKey = (date) => `${date.getFullYear()}-${date.getMonth()}`;

// Os últimos 12 meses, do mais antigo para o actual.
const lastMonths = () => {
  const today = new Date();
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() - 11 + index, 1);
    return { key: monthKey(date), label: MONTHS[date.getMonth()] };
  });
};

const countByMonth = (items, months) => months.map(({ key }) => items.filter((item) => {
  const value = item.student?.enrollmentDate;
  return value && monthKey(new Date(value)) === key;
}).length);

function Panel({ title, wide = false, children }) {
  return (
    <section className="cacoin-task-dashboard-panel" style={wide ? { gridColumn: '1 / -1' } : undefined}>
      <header>
        <div>
          <h2>{title}</h2>
        </div>
      </header>
      {children}
    </section>
  );
}

export default function SecretaryDashboardPage() {
  const [applications, setApplications] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setApplications(await getStudentApplications());
    } catch (loadError) {
      setError(loadError.response?.data?.message || loadError.message || 'Não foi possível carregar o Dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const summary = useMemo(() => {
    const months = lastMonths();
    const pending = (applications ?? []).filter((item) => item.status === 'PENDING');
    const rejected = (applications ?? []).filter((item) => item.status === 'REJECTED');
    return {
      labels: months.map(({ label }) => label),
      pending: pending.length,
      rejected: rejected.length,
      pendingByMonth: countByMonth(pending, months),
      rejectedByMonth: countByMonth(rejected, months),
    };
  }, [applications]);

  return (
    <section className="cacoin-course-page cacoin-tasks-page cacoin-task-dashboard">
      <header className="cacoin-page-heading">
        <div>
          <p className="cacoin-eyebrow">Inscrições</p>
          <h1>Dashboard</h1>
        </div>
        <div className="cacoin-page-heading-actions">
          <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={load} disabled={loading}>
            Actualizar
          </Button>
        </div>
      </header>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {loading && !applications && <p>A carregar o Dashboard…</p>}
      {applications && (
        <>
          <div className="cacoin-dashboard-kpis">
            <article className="cacoin-dashboard-kpi">
              <span>Pendentes</span>
              <strong>{summary.pending}</strong>
              <small>À espera de aprovação</small>
            </article>
            <article className="cacoin-dashboard-kpi">
              <span>Rejeitados</span>
              <strong>{summary.rejected}</strong>
              <small>A corrigir</small>
            </article>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))',
              gap: 16,
            }}
          >
            <Panel title="Evolução mensal (últimos 12 meses)" wide>
              <LineChart
                labels={summary.labels}
                series={[
                  { name: 'Pendentes', values: summary.pendingByMonth },
                  { name: 'Rejeitados', values: summary.rejectedByMonth },
                ]}
              />
            </Panel>
            <Panel title="Pendentes por mês de inscrição">
              <BarChart labels={summary.labels} series={[{ name: 'Pendentes', values: summary.pendingByMonth }]} />
            </Panel>
            <Panel title="Rejeitados por mês de inscrição">
              <BarChart labels={summary.labels} series={[{ name: 'Rejeitados', values: summary.rejectedByMonth }]} />
            </Panel>
            <Panel title="Pendentes e rejeitados">
              <PieChart
                labels={['Pendentes', 'Rejeitados']}
                series={[{ name: 'Inscrições', values: [summary.pending, summary.rejected] }]}
              />
            </Panel>
          </div>
        </>
      )}
    </section>
  );
}
