import { useMemo } from 'react';
import { displayGrade } from '../../utils/grade';
import { displayText } from '../../utils/displayText';
import { statusLabel } from '../../utils/gradeModels';
import PortalTable from './PortalTable';

const fieldText = (field) => (
  field.kind === 'STATUS' ? (statusLabel(field.text) || '—') : displayGrade(field.value)
);

export const latestPautaStats = (pautas) => {
  const latest = pautas[0];
  return [
    ['Pautas', pautas.length],
    ['Última média', latest ? displayGrade(latest.finalValue ?? latest.finalAverage) : '—'],
    ['Último resultado', latest ? (statusLabel(latest.result) || displayText(latest.result)) : '—'],
  ];
};

export default function PautaTables({ pautas }) {
  const groups = useMemo(() => {
    const found = new Map();
    pautas.forEach((row) => {
      if (!found.has(row.model)) found.set(row.model, { name: row.modelName, rows: [] });
      found.get(row.model).rows.push(row);
    });
    return [...found.values()];
  }, [pautas]);

  if (groups.length === 0) {
    return (
      <section className="portal-card">
        <PortalTable
          columns={['Ano', 'Curso', 'Categoria', 'Nível', 'Modalidade']}
          rows={[]}
          empty="Ainda não existem pautas."
          renderRow={() => null}
        />
      </section>
    );
  }

  return groups.map((group) => (
    <section className="portal-card" key={group.name}>
      {groups.length > 1 && <h2>{displayText(group.name)}</h2>}
      <PortalTable
        columns={[
          'Ano', 'Curso', 'Categoria', 'Nível', 'Modalidade',
          ...group.rows[0].fields.map((field) => field.label),
        ]}
        rows={group.rows}
        empty="Ainda não existem pautas."
        renderRow={(row) => (
          <tr key={row.id ?? row.academicYear}>
            <td>{row.academicYear}</td>
            <td>{displayText(row.courseName)}</td>
            <td>{displayText(row.categoryName)}</td>
            <td>{displayText(row.levelName)}</td>
            <td>{displayText(row.modalityName)}</td>
            {row.fields.map((field) => (
              <td key={field.code}>
                {field.code === 'FINAL' ? <strong>{fieldText(field)}</strong> : fieldText(field)}
              </td>
            ))}
          </tr>
        )}
      />
    </section>
  ));
}
