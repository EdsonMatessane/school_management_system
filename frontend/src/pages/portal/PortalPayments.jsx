import { useCallback, useState } from 'react';
import StatusBadge from '../../components/StatusBadge';
import { usePortal } from './portalSource';
import { toDisplayDate } from '../../utils/date';
import { displayText } from '../../utils/displayText';
import { formatMoney } from '../../utils/money';
import PortalCourseTabs from './PortalCourseTabs';
import PortalTable from './PortalTable';
import { chargeTone, usePortalData } from './portalUtils';

const tabs = [
  { id: 'pending', label: 'Por pagar' },
  { id: 'charges', label: 'Cobranças' },
  { id: 'history', label: 'Histórico' },
  { id: 'mobile', label: 'Mobile Money' },
];

const loadPaymentData = async (source) => {
  const [payments, enrollments] = await Promise.all([source.payments(), source.enrollments()]);
  return { ...payments, enrollments };
};

const sumOf = (rows, key) => rows.reduce((total, row) => total + Number(row[key] ?? 0), 0);

export default function PortalPayments() {
  const { source } = usePortal();
  const load = useCallback(() => loadPaymentData(source), [source]);
  const { data, loading, error } = usePortalData(load);
  const [tab, setTab] = useState('pending');
  const [course, setCourse] = useState('');

  if (loading) return <p className="portal-loading">A carregar…</p>;
  if (error) return <p className="portal-error">{error}</p>;

  const courseNames = [...new Set([
    ...data.enrollments.map((item) => item.courseName),
    ...data.charges.map((item) => item.courseName),
  ].filter(Boolean))];
  const byCourse = (row) => !course || row.courseName === course;
  const charges = data.charges.filter(byCourse);
  const history = data.history.filter(byCourse);
  const mobileMoney = data.mobileMoney.filter(byCourse);
  const chargeCourse = new Map(data.charges.map((item) => [item.id, item.courseName]));
  const groups = data.pending
    .map((group) => {
      const items = group.items.filter((item) => !course
        || !chargeCourse.has(item.itemId) || chargeCourse.get(item.itemId) === course);
      return { ...group, items, total: sumOf(items, 'amount') };
    })
    .filter((group) => group.items.length);
  const totals = course ? {
    billed: sumOf(charges, 'amount'),
    paid: sumOf(charges, 'paidAmount'),
    balance: sumOf(charges, 'balance'),
    overdue: sumOf(charges.filter((item) => item.overdue), 'balance'),
  } : data;

  return (
    <>
      <div className="portal-heading">
        <h1>Pagamentos</h1>
      </div>
      <section className="portal-card">
        <div className="portal-stats">
          {[
            ['Facturado', totals.billed],
            ['Pago', totals.paid],
            ['Em dívida', totals.balance],
            ['Em atraso', totals.overdue],
          ].map(([label, value]) => (
            <div className="portal-stat" key={label}>
              <div>
                <strong>{formatMoney(value)}</strong>
                <span>{label}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="portal-card">
        <PortalCourseTabs
          options={courseNames.map((name) => ({ key: name, label: displayText(name) }))}
          value={course}
          onChange={setCourse}
          allLabel="Todos os cursos"
        />
        <div className="portal-tabs">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`portal-tab${tab === item.id ? ' active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'pending' && (groups.length ? groups.map((group) => (
          <div key={group.kind} style={{ marginBottom: 18 }}>
            <h2>{group.label} · {formatMoney(group.total)}</h2>
            <PortalTable
              columns={['Descrição', 'Detalhe', 'Data', 'Valor']}
              rows={group.items}
              renderRow={(row) => (
                <tr key={row.itemId}>
                  <td>{displayText(row.description)}</td>
                  <td>{displayText(row.detail)}</td>
                  <td>{toDisplayDate(row.date)}</td>
                  <td>{formatMoney(row.amount)}</td>
                </tr>
              )}
            />
          </div>
        )) : <p className="portal-empty">Não tem pagamentos por fazer.</p>)}

        {tab === 'charges' && (
          <PortalTable
            columns={['Descrição', 'Curso', 'Período', 'Tipo', 'Vencimento', 'Valor', 'Pago', 'Saldo', 'Estado']}
            rows={charges}
            empty="Ainda não existem cobranças."
            renderRow={(row) => {
              const state = chargeTone(row);
              return (
                <tr key={row.id}>
                  <td>{displayText(row.description)}</td>
                  <td>{displayText(row.courseName)}</td>
                  <td>{displayText(row.periodLabel)}</td>
                  <td>{row.feeType}</td>
                  <td>{toDisplayDate(row.dueDate)}</td>
                  <td>{formatMoney(row.amount)}</td>
                  <td>{formatMoney(row.paidAmount)}</td>
                  <td>{formatMoney(row.balance)}</td>
                  <td><StatusBadge label={state.label} tone={state.tone} /></td>
                </tr>
              );
            }}
          />
        )}

        {tab === 'history' && (
          <PortalTable
            columns={['Data', 'Descrição', 'Método', 'Referência', 'Valor']}
            rows={history}
            empty="Ainda não existem pagamentos."
            renderRow={(row, index) => (
              <tr key={`${row.reference}-${index}`}>
                <td>{toDisplayDate(row.date)}</td>
                <td>{displayText(row.description)}</td>
                <td>{displayText(row.method)}</td>
                <td>{displayText(row.reference)}</td>
                <td>{formatMoney(row.amount)}</td>
              </tr>
            )}
          />
        )}

        {tab === 'mobile' && (
          <PortalTable
            columns={['Referência', 'Descrição', 'Carteira', 'Valor', 'Estado']}
            rows={mobileMoney}
            empty="Ainda não existem pagamentos Mobile Money."
            renderRow={(row) => (
              <tr key={row.id}>
                <td>{row.reference}</td>
                <td>{displayText(row.description)}</td>
                <td>{row.walletLabel}</td>
                <td>{formatMoney(row.amount)}</td>
                <td><StatusBadge label={row.statusLabel} tone={row.statusTone} /></td>
              </tr>
            )}
          />
        )}
      </section>
    </>
  );
}
