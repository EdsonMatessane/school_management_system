/**
 * Versão inglesa de todos os modelos (Declarações, Certificados e Diploma de Honra).
 * Qualquer alteração de texto num modelo português deve ser repetida aqui.
 */
import { hskOf } from './certificateModels';

const INSTITUTION = 'Cacoin Training Center';
const DIRECTOR_FULL = 'Etelvino Juvêncio Dgedge';

const MONTHS_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen',
  'nineteen', 'twenty',
];

const plain = (value) => String(value ?? '')
  .normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

// Cursos e níveis são escritos pelo utilizador: traduzem-se os conhecidos, os outros ficam iguais.
const COURSES = {
  informatica: 'Computer Studies',
  'lingua inglesa': 'English Language',
  ingles: 'English',
  'lingua mandarim': 'Mandarin Chinese',
  mandarim: 'Mandarin Chinese',
  'metodologias de ensino': 'Teaching Methodologies',
  contabilidade: 'Accounting',
  gestao: 'Management',
  'gestao de recursos humanos': 'Human Resources Management',
  'lingua portuguesa': 'Portuguese Language',
  'lingua francesa': 'French Language',
  frances: 'French',
  secretariado: 'Secretarial Studies',
  'informatica na optica do utilizador': 'Computer Literacy',
};

const LEVELS = {
  basico: 'Basic',
  elementar: 'Elementary',
  iniciante: 'Beginner',
  intermedio: 'Intermediate',
  intermediario: 'Intermediate',
  avancado: 'Advanced',
};

export const courseEn = (name) => {
  const clean = String(name ?? '').replace(/^curso\s+(de\s+)?/i, '').trim();
  return COURSES[plain(clean)] ?? clean;
};

/** «Nível 2» → «2»; «Básico» → «Basic». */
export const levelEn = (name) => {
  const clean = String(name ?? '').replace(/^n[íi]vel\s*[-:]?\s*/i, '').trim();
  return LEVELS[plain(clean)] ?? clean;
};

/** O período é guardado em português («Abril a Setembro de 2026»). */
export const periodEn = (period) => MONTHS_PT
  .reduce((text, month, index) => text.replace(new RegExp(month, 'gi'), MONTHS[index]),
    String(period ?? ''))
  .replace(/ de (\d{4})/g, ' $1')
  .replace(/ a /g, ' to ');

export const longDateEn = (iso) => {
  const [year, month, day] = String(iso ?? '').split('-').map(Number);
  if (!year || !month || !day) return 'Maputo';
  return `Maputo, ${day} ${MONTHS[month - 1]} ${year}`;
};

const durationEn = (value) => {
  const total = Number(value);
  if (!total || total < 1) return '';
  return `${total} ${total === 1 ? 'month' : 'months'}`;
};

const longDurationEn = (value) => {
  const total = Number(value);
  if (!total || total < 1) return '';
  const years = Math.floor(total / 12);
  const rest = total % 12;
  return [
    years ? `${years} ${years === 1 ? 'year' : 'years'}` : '',
    rest ? durationEn(rest) : '',
  ].filter(Boolean).join(' and ');
};

const gradeEn = (average) => {
  const value = Number(average);
  return WORDS[value] ? `${value} (${WORDS[value]}) out of 20` : `${value} out of 20`;
};

const certificateSentenceEn = (content, average, studentName) => {
  const duration = durationEn(content.durationMonths);
  return [
    { text: 'This is to certify that ' },
    { text: studentName, bold: true },
    { text: ' has completed the course in ' },
    { text: courseEn(content.courseName).toUpperCase(), bold: true },
    { text: ' at ' },
    { text: INSTITUTION, bold: true },
    ...(duration ? [{ text: ', with a duration of ' }, { text: duration, bold: true }] : []),
    { text: ', during the period of ' },
    { text: periodEn(content.period), bold: true },
    { text: ', achieving a final average mark of ' },
    { text: gradeEn(average), bold: true },
    { text: '.' },
  ];
};

const englishCourseSentence = (content, average, studentName) => {
  const duration = longDurationEn(content.durationMonths);
  return [
    { text: 'This is to certify that ' },
    { text: studentName, bold: true },
    { text: ' has completed the ' },
    { text: 'ENGLISH LANGUAGE', bold: true },
    { text: ' course - Level ' },
    { text: levelEn(content.levelName), bold: true },
    { text: ', in accordance with the Common European Framework of Reference for Languages (CEFR), at ' },
    { text: INSTITUTION, bold: true },
    ...(duration ? [{ text: ', with a duration of ' }, { text: duration, bold: true }] : []),
    { text: ', during the period of ' },
    { text: periodEn(content.period), bold: true },
    { text: ', achieving a final average mark of ' },
    { text: gradeEn(average), bold: true },
    { text: '.' },
  ];
};

const closing = {
  kind: 'p',
  before: 2,
  segments: [{ text: 'I certify that the above information is true and reflects the trainee’s '
    + 'performance during the course.' }],
};
const dateBlock = (issueDate) => ({
  kind: 'date', align: 'center', before: 2, segments: [{ text: longDateEn(issueDate) }],
});

const bullets = (items) => items.map((text) => ({ kind: 'bullet', segments: [{ text }] }));

const informaticsSections = [
  ['Theory', [
    'Explain the concepts of computing, computer, information and communication technologies;',
    'Explain the classification, processing and operation of computers;',
    'Explain the function of input, output and storage peripherals and of the computer.',
  ]],
  ['Practice', [
    'Windows 7, 8, 10 and 11 from the user’s perspective.',
    'Personalise the computer (themes, creating and managing users, icons).',
  ]],
  ['Microsoft Word', [
    'Create and organise files;',
    'Format text, including the insertion of tables;',
    'Format administrative and various other documents.',
  ]],
  ['Microsoft Excel', [
    'Create financial spreadsheets (cash flow, stock-in and stock-out control sheets);',
    'Create and format school mark sheets (termly and annual);',
    'Study and analyse charts.',
  ]],
  ['Microsoft PowerPoint', [
    'Create and format customised presentations (for seminars and conferences);',
    'Manage presentations and slide coordination.',
  ]],
];

const excelSkills = [
  'Create professional spreadsheets;',
  'Perform graphical analyses;',
  'Automate information lookups in large data sets with VLOOKUP, HLOOKUP, XLOOKUP and INDEX MATCH;',
  'Count large data sets with COUNTBLANK, COUNTA, COUNT, COUNTIF and COUNTIFS;',
  'Produce quick grand totals with SUM;',
  'Save time by automating totals, especially in large data sets, with SUMIF and SUMIFS;',
  'Produce Pivot Table reports;',
  'Produce Pivot Chart analyses and reports;',
  'Analyse trends with Slicers and Timelines;',
  'Analyse and break down billing with Pivot Charts;',
  'Create monitoring Dashboards;',
  'Create automated customer records with Forms, automating repetitive tasks with macros.',
];

const opening = (studentName, course) => [
  { text: `I, ${DIRECTOR_FULL}, General Director of ${INSTITUTION}, hereby declare for all due purposes that ` },
  { text: studentName, bold: true },
  { text: ' has completed the course in ' },
  { text: course, bold: true },
  { text: ' at this institution, acquiring the following skills:' },
];

const informatics1 = ({ studentName, issueDate }, course) => [
  opening(studentName, course),
  ...informaticsSections.flatMap(([title, items]) => [
    { kind: 'heading', segments: [{ text: title, bold: true }] },
    ...bullets(items),
  ]),
  closing,
  dateBlock(issueDate),
];

const informatics2 = ({ studentName, issueDate }, course) => [
  opening(studentName, course),
  ...bullets(excelSkills),
  closing,
  dateBlock(issueDate),
];

const BASIC_ADVANCED = 'Computer Studies, from Basic to Advanced level';
const DECLARATION = 'STATEMENT OF LEVEL ACHIEVEMENT';

const MODELS = {
  HONOR_DIPLOMA: { name: 'Diploma of Honour' },
  INFORMATICS_BASIC_ADVANCED: {
    name: 'Certificate - Computer Studies Course',
    title: 'CERTIFICATE',
    subtitle: 'OF COMPLETION',
    sentenceOf: certificateSentenceEn,
    programmeOf: () => ({
      title: 'COURSE CONTENTS',
      sections: informaticsSections.map(([title, items]) => ({ title, items })),
      skills: { title: 'Excel Skills', items: excelSkills },
    }),
  },
  TEACHING_METHODOLOGIES: {
    name: 'Certificate - Teaching Methodologies Course',
    title: 'CERTIFICATE',
    subtitle: 'OF COMPLETION',
    sentenceOf: certificateSentenceEn,
    topicsTitle: 'COURSE CONTENTS',
    topics: [
      'Conditions and environment for the teaching and learning process;',
      'Didactics and the teaching and learning process: the didactic categories;',
      'Management of the teaching and learning process and characteristics of the classroom;',
      'Planning of the teaching and learning process;',
      'The teaching and learning process and the conception of the learner;',
      'Learning and attention to the learner’s individual needs;',
      'Assessment of learning and design of assessment instruments.',
    ],
  },
  ENGLISH_COURSE_CERTIFICATE: {
    name: 'Certificate - English Course',
    title: 'CERTIFICATE',
    subtitle: 'OF COMPLETION',
    sentenceOf: englishCourseSentence,
  },
  MANDARIN_LEVEL_1_DECLARATION: {
    name: 'Statement of Level - Mandarin Course',
    title: DECLARATION,
    subtitle: 'Mandarin',
    paragraphsOf: ({ studentName, levelName, nextLevelName }) => {
      const level = levelName ? levelEn(levelName) : '';
      const next = nextLevelName ? levelEn(nextLevelName) : '';
      return [
        [
          { text: `I, ${DIRECTOR_FULL}, Director of ${INSTITUTION}, hereby declare for all due purposes that ` },
          { text: studentName, bold: true },
          { text: ' has successfully completed all the course units and practical activities of the Mandarin course' },
          ...(level && !/^sem\b/i.test(level)
            ? [{ text: ' — ' }, { text: `Level ${level}`, bold: true }] : []),
          { text: ', in accordance with the learning objectives established under the ROO Method.' },
        ],
        [{ text: 'This course covered the core competences of Mandarin Chinese, namely: pinyin and '
          + 'tones, introduction to the writing system, essential ' + hskOf(levelName) + ' vocabulary, basic grammatical '
          + 'structures, and survival communication practice in spoken and written contexts.' }],
        [
          { text: 'This declaration is valid in accordance with the international standards for the '
            + 'teaching of Mandarin Chinese (HSK — Hanyu Shuiping Kaoshi)' },
          ...(next
            ? [{ text: ' and entitles the bearer to proceed to ' }, { text: `Level ${next}`, bold: true }]
            : []),
          { text: '.' },
        ],
      ];
    },
  },
  ENGLISH_LEVEL_DECLARATION: {
    name: 'Statement of Level - English Course',
    title: DECLARATION,
    subtitle: 'English Language',
    paragraphsOf: ({ studentName, levelName, average }) => [
      [
        { text: INSTITUTION, bold: true },
        { text: ' hereby declares that ' },
        { text: studentName, bold: true },
        { text: ' has successfully completed the English course, level ' },
        { text: levelEn(levelName), bold: true },
        { text: ', in accordance with the Common European Framework of Reference for Languages, '
          + 'having qualified in all the skill areas comprising ' },
        { text: 'Reading, Speaking, Listening and Writing', bold: true },
        { text: ', with a final mark of ' },
        { text: String(average ?? ''), bold: true },
        { text: ' out of 20.' },
      ],
    ],
  },
  INFORMATICS_LEVEL_DECLARATION: {
    name: 'Statement of Level - Computer Course - template 1',
    title: DECLARATION,
    subtitle: 'Computer Studies',
    paragraphsOf: (context) => informatics1(context,
      `${courseEn(context.courseName)}, level ${levelEn(context.levelName)}`),
  },
  INFORMATICS_LEVEL_DECLARATION_2: {
    name: 'Statement of Level - Computer Course - template 2',
    title: DECLARATION,
    subtitle: 'Computer Studies',
    paragraphsOf: (context) => informatics2(context, courseEn(context.courseName)),
  },
  INFORMATICS_BASIC_ADVANCED_DECLARATION_1: {
    name: 'Statement of Level - Computer Course - Basic to Advanced - template 1',
    title: DECLARATION,
    subtitle: 'Computer Studies',
    paragraphsOf: (context) => informatics1(context, BASIC_ADVANCED),
  },
  INFORMATICS_BASIC_ADVANCED_DECLARATION_2: {
    name: 'Statement of Level - Computer Course - Basic to Advanced - template 2',
    title: DECLARATION,
    subtitle: 'Computer Studies',
    paragraphsOf: (context) => informatics2(context, BASIC_ADVANCED),
  },
};

const MOTTO_PT = 'quem investe no conhecimento, investe no futuro';

/** O lema predefinido é traduzido; um lema próprio das definições fica como foi escrito. */
export const mottoEn = (motto) => (plain(motto).replace(/[.\s]+$/, '') === MOTTO_PT
  ? 'Whoever Invests in Knowledge Invests in the Future' : motto);

export const englishModelOf = (model) => ({ ...model, ...MODELS[model.code] });
