import { systemDate } from './systemDate';

/** Línguas em que um documento pode ser gerado. */
export const DOCUMENT_LANGUAGES = [
  { code: 'pt', label: 'Português' },
  { code: 'en', label: 'Inglês' },
];

// Base comum das declarações de Informática (texto longo, pode ocupar duas páginas).
const informaticsBase = {
  kind: 'declaration',
  compact: true,
  title: 'DECLARAÇÃO DE NÍVEL',
  subtitle: 'Informática',
};

/** Modelos de certificado. Cada novo modelo entra aqui (e no catálogo do backend). */
// Curso fixo (em vez do curso e nível da pauta) nos modelos «Nível Básico ao Avançado».
const BASIC_ADVANCED = [{ text: 'Informática, do nível Básico ao Avançado', bold: true }];

function informaticsParagraphs1({ studentName, courseName, levelName, issueDate }, course) {
  return [
    [
      { text: `Eu, ${DECLARATION_DIRECTOR_FULL}, Director Geral da ${CERTIFICATE_INSTITUTION}, `
        + 'declaro para os devidos fins que ' },
      { text: studentName, bold: true },
      { text: ', concluiu o curso de ' },
      ...(course ?? [{ text: `${courseName} nível ${levelName}` }]),
      { text: ' nesta instituição, obtendo as seguintes habilidades:' },
    ],
    ...informaticsSections.flatMap(({ title, items }) => [
      { kind: 'heading', segments: [{ text: title, bold: true }] },
      ...items.map((text) => ({ kind: 'bullet', segments: [{ text }] })),
    ]),
    closingBlock,
    dateBlock(issueDate),
  ];
}

function informaticsParagraphs2({ studentName, courseName, issueDate }, course) {
  return [
    [
      { text: `Eu, ${DECLARATION_DIRECTOR_FULL}, Director da ${CERTIFICATE_INSTITUTION}, `
        + 'declaro para os devidos fins que ' },
      { text: studentName, bold: true },
      { text: ', concluiu o curso de ' },
      ...(course ?? [{ text: courseName }]),
      { text: ' nesta instituição, obtendo as seguintes habilidades:' },
    ],
    ...excelSkills.map((text) => ({ kind: 'bullet', segments: [{ text }] })),
    closingBlock,
    dateBlock(issueDate),
  ];
}

/** Exames do curso de Inglês (códigos das colunas da pauta), pela ordem da tabela do verso. */
export const ENGLISH_EXAMS = [
  ['ERD', 'Reading (Leitura)'],
  ['EWR', 'Writing (Escrita)'],
  ['EGR', 'Grammar (Gramática)'],
  ['ELI', 'Listening (Compreensão Oral)'],
  ['ESP', 'Speaking (Expressão Oral)'],
];

function englishSentence(content, average, studentName) {
  const level = String(content.levelName ?? '').replace(/^n[íi]vel\s*[-:]?\s*/i, '');
  const duration = longDurationText(content.durationMonths);
  const value = gradeText(average).replace(/\s+valor(es)?$/, '');
  return [
    { text: 'A ' },
    { text: CERTIFICATE_INSTITUTION, bold: true },
    { text: ' certifica que o(a) senhor(a) ' },
    { text: studentName, bold: true },
    { text: ' concluiu o curso de ' },
    { text: 'LÍNGUA INGLESA', bold: true },
    { text: ' - Nível ' },
    { text: level, bold: true },
    { text: ', de acordo com o Quadro Europeu Comum de Referência para as Línguas (QECR)' },
    ...(duration ? [{ text: ', com a duração de ' }, { text: duration, bold: true }] : []),
    { text: ', no período de ' },
    { text: content.period, bold: true },
    { text: ', tendo obtido a média final de ' },
    { text: value, bold: true },
    { text: Number(average) === 1 ? ' valor.' : ' valores.' },
  ];
}

export const certificateModels = [
  {
    // Qualquer curso e nível, sem pauta nem restrições; numeração DH000001.
    code: 'HONOR_DIPLOMA',
    kind: 'diploma',
    name: 'Diploma de Honra',
  },
  {
    code: 'INFORMATICS_BASIC_ADVANCED',
    name: 'Certificado - Curso de Informática',
    title: 'CERTIFICADO',
    subtitle: 'DE CONCLUSÃO',
    // Verso em duas colunas com os conteúdos das duas declarações de Informática.
    programmeOf: () => ({
      title: 'CONTEÚDOS PROGRAMÁTICOS',
      sections: informaticsSections,
      skills: { title: 'Habilidades em Excel', items: excelSkills },
    }),
  },
  {
    // Igual ao modelo anterior; o verso traz, além disso, os conteúdos abordados (fixos).
    code: 'TEACHING_METHODOLOGIES',
    name: 'Certificado - Curso de Metodologias de Ensino',
    title: 'CERTIFICADO',
    subtitle: 'DE CONCLUSÃO',
    topicsTitle: 'CONTEÚDOS PROGRAMÁTICOS',
    topics: [
      'Condições e ambiente de realização do processo de ensino-aprendizagem;',
      'Didáctica e processo de ensino-aprendizagem: as categorias didácticas;',
      'Gestão do processo de ensino-aprendizagem e características da sala de aula;',
      'Planificação do processo de ensino-aprendizagem;',
      'Processo de ensino-aprendizagem e concepção do aluno;',
      'Aprendizagem e atendimento às particularidades do aluno;',
      'Avaliação das aprendizagens e construção de instrumentos.',
    ],
  },
  {
    // Mesmo desenho do certificado de Informática; texto próprio e notas dos exames no verso.
    code: 'ENGLISH_COURSE_CERTIFICATE',
    name: 'Certificado - Curso de Inglês',
    title: 'CERTIFICADO',
    subtitle: 'DE CONCLUSÃO',
    sentenceOf: englishSentence,
    examTable: true,
  },
  {
    // Declaração (A4 vertical, página única, numeração própria CACOIN-{ano}-DEC0001).
    code: 'MANDARIN_LEVEL_1_DECLARATION',
    kind: 'declaration',
    name: 'Declaração de Nível - Curso de Mandarim',
    title: 'DECLARAÇÃO DE NÍVEL',
    subtitle: 'Mandarim',
  },
  {
    // Declaração de nível do curso de Inglês (mesmo desenho da declaração de Mandarim).
    code: 'ENGLISH_LEVEL_DECLARATION',
    kind: 'declaration',
    name: 'Declaração de Nível - Curso de Inglês',
    title: 'DECLARAÇÃO DE NÍVEL',
    subtitle: 'Língua Inglesa',
    // Texto próprio: usa o estudante, o nível e a nota final da pauta.
    paragraphsOf: ({ studentName, levelName, average }) => [
      [
        { text: 'A ' },
        { text: CERTIFICATE_INSTITUTION, bold: true },
        { text: ' declara que o(a) senhor(a) ' },
        { text: studentName, bold: true },
        { text: ' concluiu com êxito o curso de inglês nível ' },
        { text: levelName, bold: true },
        { text: ', de acordo com o Quadro Europeu Comum de Referência para Línguas, tendo sido '
          + 'habilitado(a) em todos os ramos que compreendem ' },
        { text: 'Reading, Speaking, Listening e Writing', bold: true },
        { text: ', com nota final ' },
        { text: String(average ?? ''), bold: true },
        { text: ' valores.' },
      ],
    ],
  },
  {
    // Declaração de nível do curso de Informática: texto longo, pode ocupar duas páginas.
    code: 'INFORMATICS_LEVEL_DECLARATION',
    ...informaticsBase,
    name: 'Declaração de Nível - Curso de Informática - modelo 1',
    paragraphsOf: informaticsParagraphs1,
  },
  {
    // Declaração de Informática (Excel): sem nível, só a lista de habilidades.
    code: 'INFORMATICS_LEVEL_DECLARATION_2',
    ...informaticsBase,
    name: 'Declaração de Nível - Curso de Informática - modelo 2',
    paragraphsOf: informaticsParagraphs2,
  },
  {
    ...informaticsBase,
    code: 'INFORMATICS_BASIC_ADVANCED_DECLARATION_1',
    name: 'Declaração de Nível - Curso de Informática - Nível Básico ao Avançado - modelo 1',
    paragraphsOf: (context) => informaticsParagraphs1(context, BASIC_ADVANCED),
  },
  {
    ...informaticsBase,
    code: 'INFORMATICS_BASIC_ADVANCED_DECLARATION_2',
    name: 'Declaração de Nível - Curso de Informática - Nível Básico ao Avançado - modelo 2',
    paragraphsOf: (context) => informaticsParagraphs2(context, BASIC_ADVANCED),
  },
];

const excelSkills = [
  'Criar planilhas profissionais;',
  'Fazer análises gráficas;',
  'Automatizar a busca por informações em grandes conjuntos de dados com PROCV, PROCH, PROCX e ÍNDICE CORRESP;',
  'Contar grandes conjuntos de dados com CONTAR.VAZIO, CONT.VALORES, CONT.NÚMEROS, CONT.SE e CONT.SES;',
  'Fazer somatórios rápidos com SOMA para totais gerais;',
  'Economizar tempo ao automatizar somatórios, especialmente em grandes conjuntos de dados com SOMA.SE e SOMA.SES;',
  'Fazer relatórios de Tabelas Dinâmicas;',
  'Fazer análises e relatórios de Gráficos Dinâmicos;',
  'Analisar tendências com Segmentação de Dados e Linha do Tempo;',
  'Analisar e detalhar facturação com Gráficos Dinâmicos;',
  'Criar Dashboards para monitoramento;',
  'Criar Cadastros Automáticos de Cliente com Formulário, para automatização de tarefas repetitivas com macros.',
];

// Fecho e data: duas linhas de intervalo; a data vai centrada.
const closingBlock = {
  kind: 'p',
  before: 2,
  segments: [{ text: 'Certifico que as informações acima são verdadeiras e correspondem ao '
    + 'desempenho do(a) formando(a) durante o curso.' }],
};
const dateBlock = (issueDate) => ({
  kind: 'date', align: 'center', before: 2, segments: [{ text: longDate(issueDate) }],
});

const informaticsSections = [
  {
    title: 'Teoria',
    items: [
      'Dar conceitos de informática, computador, tecnologias de informação e comunicação;',
      'Explicar a classificação, processamento e funcionamento dos computadores;',
      'Explicar a funcionalidade de periféricos de entrada, saída, armazenamento e do computador.',
    ],
  },
  {
    title: 'Prática',
    items: [
      'Windows 7, 8, 10, 11 na ótica do utilizador.',
      'Personalizar o computador (temas, criação e gestão de usuários, ícones).',
    ],
  },
  {
    title: 'Pacote Microsoft Word',
    items: [
      'Criar e organizar ficheiro;',
      'Formatar texto incluindo inserção de tabelas;',
      'Formatar documentos administrativos e documentos diversos.',
    ],
  },
  {
    title: 'Pacote Microsoft Excel',
    items: [
      'Criação de planilhas financeiras (fluxo-caixa, planilhas de controle de entrada e saída-stock);',
      'Criação e formatação de pautas escolares (trimestrais e anuais);',
      'Estudo e análise gráfica.',
    ],
  },
  {
    title: 'Microsoft PowerPoint',
    items: [
      'Criação e formatação de apresentações personalizadas (para seminários, conferências);',
      'Gestão de apresentação e coordenadas de slides.',
    ],
  },
];

/** «Maputo, aos 20 de Dezembro de 2026». */
export const longDate = (iso) => {
  const [year, month, day] = String(iso ?? '').split('-').map(Number);
  if (!year || !month || !day) return 'Maputo';
  return `Maputo, aos ${day} de ${months[month - 1]} de ${year}`;
};

export const isDeclaration = (model) => model?.kind === 'declaration';

export const isDiploma = (model) => model?.kind === 'diploma';

/** Nome completo do director, na abertura do texto das declarações. */
export const DECLARATION_DIRECTOR_FULL = 'Etelvino Juvêncio Dgedge';

/** Parágrafos da declaração em segmentos (negrito nos destaques). */
export const declarationParagraphs = (model, studentName, certificate) => (
  model.paragraphsOf
    ? model.paragraphsOf({
      studentName,
      levelName: certificate?.content?.levelName ?? '',
      nextLevelName: certificate?.content?.nextLevelName ?? '',
      courseName: certificate?.content?.courseName ?? '',
      issueDate: certificate?.content?.issueDate,
      average: certificate?.finalAverage,
    })
    : mandarinParagraphs(
      certificate?.content?.levelName, certificate?.content?.nextLevelName, studentName)
);

/** «Nível 2» → «2»; vazio quando o curso não tem nível. */
export const levelNumber = (name) => {
  const value = String(name ?? '').replace(/^n[íi]vel\s*[-:]?\s*/i, '').trim();
  return /^sem\b/i.test(value) ? '' : value;
};

/** HSK correspondente ao nível: «II» ou «2» → «HSK2»; sem número reconhecido fica só «HSK». */
export const hskOf = (levelName) => {
  const value = levelNumber(levelName).toUpperCase();
  const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'].indexOf(value) + 1;
  const number = roman || (/^[1-9]$/.test(value) ? Number(value) : 0);
  return `HSK${number || ''}`;
};

const mandarinParagraphs = (levelName, nextLevelName, studentName) => {
  const level = levelNumber(levelName);
  const next = levelNumber(nextLevelName);
  return [
    [
      { text: `Eu, ${DECLARATION_DIRECTOR_FULL}, Director da Cacoin Training Center, declaro para os devidos fins que ` },
      { text: studentName, bold: true },
      { text: ', concluiu com êxito todas as unidades curriculares e actividades práticas do Curso de Mandarim' },
      ...(level ? [{ text: ' — ' }, { text: `Nível ${level}`, bold: true }] : []),
      { text: ', de acordo com os objectivos de aprendizagem estabelecidos no âmbito do Método ROO.' },
    ],
    [{ text: `Este curso contemplou o domínio de competências fundamentais em língua mandarim, nomeadamente: pinyin e tons, introdução ao sistema de escrita, vocabulário essencial de nível ${hskOf(levelName)}, estruturas gramaticais básicas, e práticas comunicativas de sobrevivência em contexto oral e escrito.` }],
    [
      { text: 'A presente declaração é válida em conformidade com os padrões internacionais de ensino de língua mandarim (HSK — Hanyu Shuiping Kaoshi)' },
      ...(next
        ? [{ text: ' e permite ao portador prosseguir para o ' }, { text: `Nível ${next}`, bold: true }]
        : []),
      { text: '.' },
    ],
  ];
};

export const certificateModelOf = (code) => (
  certificateModels.find((model) => model.code === code) ?? certificateModels[1]
);

export const certificateStatusLabels = {
  ISSUED: 'Gerado',
  SHARED: 'Reencaminhado',
  RECEIVED: 'Recebido',
  PRINTED: 'Impresso',
  DELIVERED: 'Entregue',
};

export const certificateStatusClasses = {
  ISSUED: 'cacoin-status-pending',
  SHARED: 'cacoin-status-pending',
  RECEIVED: 'cacoin-status-pending',
  PRINTED: 'cacoin-status-pending',
  DELIVERED: 'cacoin-status-paid',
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

/** «6 meses», «1 ano», «1 ano e 6 meses». */
export const longDurationText = (months) => {
  const total = Number(months);
  if (!total || total < 1) return '';
  const years = Math.floor(total / 12);
  const rest = total % 12;
  return [
    years ? `${years} ${years === 1 ? 'ano' : 'anos'}` : '',
    rest ? durationText(rest) : '',
  ].filter(Boolean).join(' e ');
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
    { text: ' certifica que o(a) senhor(a) ' },
    { text: studentName, bold: true },
    { text: ' concluiu o curso de ' },
    { text: String(content.courseName ?? '').toLocaleUpperCase('pt-MZ'), bold: true },
    ...(duration ? [{ text: ', com a duração de ' }, { text: duration, bold: true }] : []),
    { text: ', no período de ' },
    { text: content.period, bold: true },
    { text: ', tendo obtido a média final de ' },
    { text: gradeText(average), bold: true },
    { text: '.' },
  ];
};
