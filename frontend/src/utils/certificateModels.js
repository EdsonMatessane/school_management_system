import { systemDate } from './systemDate';

/** Modelos de certificado. Cada novo modelo entra aqui (e no catálogo do backend). */
export const certificateModels = [
  {
    code: 'INFORMATICS_BASIC_ADVANCED',
    name: 'Certificado de Informática de Nível Básico ao Avançado',
    title: 'CERTIFICADO',
    subtitle: 'DE CONCLUSÃO',
    defaultCourseName: 'Informática, do Básico ao Avançado',
  },
];

export const certificateModelOf = (code) => (
  certificateModels.find((model) => model.code === code) ?? certificateModels[0]
);

export const certificateStatusLabels = {
  ISSUED: 'Gerado',
  SHARED: 'Reencaminhado',
  RECEIVED: 'Recebido',
};

export const certificateStatusClasses = {
  ISSUED: 'cacoin-status-pending',
  SHARED: 'cacoin-status-pending',
  RECEIVED: 'cacoin-status-paid',
};

const months = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const words = [
  'zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez',
  'onze', 'doze', 'treze', 'catorze', 'quinze', 'dezasseis', 'dezassete', 'dezoito',
  'dezanove', 'vinte',
];

/** «13 (treze) valores». */
export const gradeText = (average) => {
  const value = Number(average);
  const word = words[value] ?? '';
  const label = value === 1 ? 'valor' : 'valores';
  return word ? `${value} (${word}) ${label}` : `${value} ${label}`;
};

const parts = (iso) => {
  const [year, month] = String(iso ?? '').split('-').map(Number);
  return year && month ? { year, month } : null;
};

/** «Abril a Setembro de 2026» (ou com os anos, se mudam). */
export const periodText = (startIso, endIso) => {
  const start = parts(startIso);
  const end = parts(endIso);
  if (!start && !end) return '';
  if (!start || !end) {
    const only = start ?? end;
    return `${months[only.month - 1]} de ${only.year}`;
  }
  if (start.year === end.year && start.month === end.month) {
    return `${months[start.month - 1]} de ${start.year}`;
  }
  if (start.year === end.year) {
    return `${months[start.month - 1]} a ${months[end.month - 1]} de ${end.year}`;
  }
  return `${months[start.month - 1]} de ${start.year} a ${months[end.month - 1]} de ${end.year}`;
};

export const todayIso = () => {
  const date = systemDate();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
};

/** Conteúdo inicial do formulário a partir do estudante (pauta) escolhido. */
export const initialCertificateContent = (model, candidate) => ({
  courseName: model.defaultCourseName,
  period: periodText(candidate?.periodStart, candidate?.periodEnd),
  trainerName: candidate?.trainerName ?? '',
  directorName: candidate?.directorName ?? '',
  issueDate: todayIso(),
  statements: [],
});

/** Frase do certificado em segmentos; os destaques a negrito vêm dos campos editáveis. */
export const certificateSentence = (content, average) => [
  { text: 'Frequentou o curso de ' },
  { text: content.courseName, bold: true },
  { text: ', obtendo a média final de ' },
  { text: gradeText(average), bold: true },
  { text: ', no período de ' },
  { text: content.period, bold: true },
  { text: '.' },
];
