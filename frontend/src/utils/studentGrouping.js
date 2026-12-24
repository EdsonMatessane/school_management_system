// Agrupa nas exportações as linhas do mesmo estudante (uma por curso/inscrição),
// para os dados do estudante aparecerem uma única vez, em células unidas.
const STUDENT_LABELS = new Set([
  'N.º', 'Código do Estudante', 'Nome', 'Nome do Pai', 'Nome da Mãe', 'Género',
  'Data de Nascimento', 'Número de BI', 'Data de Emissão', 'Data de Validade', 'NUIT',
  'País', 'Naturalidade', 'Província', 'Distrito', 'Endereço', 'Telefone', 'Email',
  'WhatsApp', 'SMS',
]);

function findCodeColumn(columns) {
  const byLabel = (label) => columns.find((column) => column.label === label);
  // Os relatórios financeiros usam «Código» + «Estudante».
  return byLabel('Código do Estudante') ?? (byLabel('Estudante') ? byLabel('Código') : undefined);
}

/**
 * Devolve `null` quando nenhum estudante se repete (a exportação fica como estava).
 * Caso contrário devolve as linhas juntas por estudante, numeradas por estudante.
 */
export function groupStudentRows(columns, rows, details = []) {
  const codeColumn = findCodeColumn(columns);
  if (!codeColumn) return null;

  const groups = new Map();
  let students = 0;
  rows.forEach((row) => {
    const code = String(row[codeColumn.key] ?? '').trim();
    // A linha de saldo total (sem número) e linhas sem código ficam isoladas.
    const isStudent = row.reportRowNumber !== '' && code !== '' && code !== '—';
    const key = isStudent ? code : row;
    if (!groups.has(key)) groups.set(key, { isStudent, rows: [] });
    groups.get(key).rows.push(row);
  });
  const list = [...groups.values()];
  if (!list.some((group) => group.rows.length > 1)) return null;

  const numbered = list.map((group) => {
    const isSummary = group.rows[0].reportRowNumber === '';
    if (!isSummary) students += 1;
    const number = isSummary ? '' : students;
    return group.rows.map((row) => ({ ...row, reportRowNumber: number }));
  });

  const mergeKeys = new Set(columns
    .filter(({ label }) => (
      STUDENT_LABELS.has(label) || label === 'Estudante' || label === codeColumn.label
    ))
    .map(({ key }) => key));

  const total = { label: 'Total de estudantes', value: students };
  const position = details.findIndex(({ label }) => label === 'Total de registos');
  const newDetails = position < 0
    ? [...details, total]
    : [...details.slice(0, position), total, ...details.slice(position)];

  return { groups: numbered, rows: numbered.flat(), mergeKeys, details: newDetails };
}

/** Só se une uma coluna quando o valor é igual em todas as linhas do estudante. */
export function canMerge(grouped, group, key) {
  return group.length > 1
    && grouped.mergeKeys.has(key)
    && group.every((row) => row[key] === group[0][key]);
}
