import { systemDate } from './systemDate';

/** Modelos de certificado. Cada novo modelo entra aqui (e no catálogo do backend). */
export const certificateModels = [
  {
    code: 'INFORMATICS_BASIC_ADVANCED',
    name: 'Certificado de Informática de Nível Básico ao Avançado',
    title: 'CERTIFICADO',
    subtitle: 'DE CONCLUSÃO',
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

/** «6 meses». */
export const durationText = (months) => {
  const value = Number(months);
  if (!value || value < 1) return '';
  return `${value} ${value === 1 ? 'mês' : 'meses'}`;
};

/** Nome que assina todos os certificados (não editável). */
export const CERTIFICATE_DIRECTOR = 'Etelvino J. Dgedge';

/** Nome da instituição impresso no certificado (texto fixo, não é lido das definições). */
export const CERTIFICATE_INSTITUTION = 'Cacoin Training Center';

/** Conteúdo inicial do formulário: só a data de emissão e os dizeres da página 2 são editáveis. */
export const initialCertificateContent = () => ({
  issueDate: todayIso(),
  statements: [],
});

/**
 * Dizeres do certificado em segmentos (negrito nos destaques). Vêm sempre do sistema (curso,
 * duração, média e período): já não são editáveis.
 */
export const certificateSentence = (content, average, studentName) => {
  const duration = durationText(content.durationMonths);
  return [
    { text: 'A ' },
    { text: CERTIFICATE_INSTITUTION, bold: true },
    { text: ', tem a honra de atribuir o presente certificado de conclusão de curso ao senhor(a) ' },
    { text: studentName, bold: true },
    { text: ', frequentou o curso de ' },
    { text: content.courseName, bold: true },
    ...(duration ? [{ text: ' com duração de ' }, { text: duration, bold: true }] : []),
    { text: ', obtendo a média final de ' },
    { text: gradeText(average), bold: true },
    { text: ', no período de ' },
    { text: content.period, bold: true },
    { text: '.' },
  ];
};
