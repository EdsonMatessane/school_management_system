import { useEffect, useState } from 'react';
import { Alert, Autocomplete, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField } from '@mui/material';
import DataExportMenu from '../../components/DataExportMenu';
import { getReport } from '../../services/api';
import { months, reportTypes } from './reportTypes';

export default function ReportsPage({ annual = false }) {
  const now = new Date();
  const [type, setType] = useState(reportTypes[0]);
  const [month, setMonth] = useState(months[now.getMonth()]);
  const [year, setYear] = useState(now.getFullYear());
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const current = type.current || /-(pending|overdue)$/.test(type.id) || type.id === 'students-inactive';
  const period = current
    ? `Situação em ${now.toLocaleDateString('pt-MZ')}`
    : annual ? String(year) : `${month.label} de ${year}`;
  const title = `Relatório ${annual ? 'anual' : 'mensal'} de ${type.label.toLowerCase()}`;

  useEffect(() => {
    let active = true;
    setReport(null);
    setError('');
    getReport(type.id, { year, month: annual ? undefined : month.id })
      .then((data) => active && setReport(data))
      .catch((failure) => active && setError(failure.response?.data?.message || failure.message));
    return () => { active = false; };
  }, [type, month, year, annual]);

  const select = (label, value, options, onChange, width) => (
    <Autocomplete
      disableClearable
      size="small"
      options={options}
      value={value}
      groupBy={(option) => option.group}
      isOptionEqualToValue={(option, selected) => option.id === selected.id}
      onChange={(_, selected) => onChange(selected)}
      sx={{ width }}
      renderInput={(params) => <TextField {...params} size="small" label={label} />}
    />
  );

  return (
    <section className="cacoin-course-page cacoin-tasks-page">
      <header className="cacoin-page-heading">
        <div>
          <h1>{annual ? 'Relatório Anual' : 'Relatório Mensal'}</h1>
        </div>
        <div className="cacoin-page-heading-actions">
          <DataExportMenu
            columns={report?.columns ?? []}
            rows={report?.rows ?? []}
            filename={`relatorio-${type.id}-${year}${annual ? '' : `-${month.id}`}`}
            title={title}
            summary={report?.total ? `Saldo Total: ${report.total}` : undefined}
            details={[{ label: 'Período', value: period }, { label: 'Total de registos', value: report?.rows.length ?? 0 }]}
            disabled={!report?.rows.length}
            onError={(failure) => setError(failure.message)}
          />
        </div>
      </header>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        {select('Relatório', type, reportTypes, setType, 340)}
        {!annual && !current && select('Mês', month, months, setMonth, 180)}
        {!current && <TextField size="small" type="number" label="Ano" value={year} onChange={(event) => setYear(Number(event.target.value))} sx={{ width: 120 }} />}
      </div>
      {error && <Alert severity="error">{error}</Alert>}
      {!report && !error && <p>A carregar…</p>}
      {report && (
        <TableContainer sx={{ maxHeight: '65vh' }}>
          <Table size="small" stickyHeader sx={{ '& th, & td': { whiteSpace: 'nowrap' } }}>
            <TableHead>
              <TableRow>
                <TableCell>N.º</TableCell>
                {report.columns.map((column) => <TableCell key={column.key}>{column.label}</TableCell>)}
              </TableRow>
            </TableHead>
            <TableBody>
              {report.rows.map((row, index) => (
                <TableRow key={index}>
                  <TableCell>{index + 1}</TableCell>
                  {report.columns.map((column) => <TableCell key={column.key}>{row[column.key]}</TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {report?.total && <p><strong>Saldo Total: {report.total}</strong></p>}
      {report && !report.rows.length && <p>Sem registos.</p>}
    </section>
  );
}
