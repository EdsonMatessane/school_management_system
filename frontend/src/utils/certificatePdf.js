import { publicPageUrl } from './institution';
import { jsPDF } from 'jspdf';
import { downloadFile } from './dataExport';
import { toDisplayDate } from './date';
import { qrMatrix } from './qrcode';
import { buildDiplomaPdf } from './diplomaPdf';
import frontBackground from '../assets/certificate-bg.jpg?inline';
import {
  CERTIFICATE_DIRECTOR,
  CERTIFICATE_INSTITUTION,
  ENGLISH_EXAMS,
  certificateModelOf,
  certificateSentence,
  declarationParagraphs,
  isDeclaration,
  isDiploma,
  longDate,
} from './certificateModels';
import {
  courseEn, englishModelOf, levelEn, longDateEn, mottoEn, periodEn,
} from './certificateModelsEn';

/** Textos fixos do desenho, por língua. */
const LABELS = {
  pt: {
    footer: (number, date) => `N.º ${number} · Emitido em ${date}`,
    number: (value) => `N.º ${value}`,
    issued: (date) => `Emitido em ${date}`,
    secretary: 'Secretaria',
    director: 'Director Geral',
    additional: 'INFORMAÇÕES ADICIONAIS',
    qualifications: 'QUALIFICAÇÕES',
    remarks: 'OBSERVAÇÕES',
    statements: 'DIZERES',
    certificateNumber: (number) => `Certificado N.º ${number}`,
    exam: 'Exame',
    mark: 'Nota (valores)',
    examIntro: (name, code) => [
      { text: 'Seguem as qualificações do(a) estudante ' },
      { text: name, bold: true },
      { text: code ? ` (código ${code})` : '' },
      { text: ', obtidas nos exames do curso de Língua Inglesa, avaliadas nas competências de '
        + 'leitura, escrita, gramática, compreensão oral e expressão oral, numa escala de 0 a 20 valores:' },
    ],
    rows: ['Estudante', 'Código de estudante', 'Curso', 'Período', 'Média final', 'Emitido em'],
    average: (value) => `${value} valores`,
    locale: 'pt-PT',
  },
  en: {
    footer: (number, date) => `No. ${number} · Issued on ${date}`,
    number: (value) => `No. ${value}`,
    issued: (date) => `Issued on ${date}`,
    secretary: 'Secretary',
    director: 'General Director',
    additional: 'ADDITIONAL INFORMATION',
    qualifications: 'QUALIFICATIONS',
    remarks: 'REMARKS',
    statements: 'NOTES',
    certificateNumber: (number) => `Certificate No. ${number}`,
    exam: 'Exam',
    mark: 'Mark (out of 20)',
    examIntro: (name, code) => [
      { text: 'The following are the results of student ' },
      { text: name, bold: true },
      { text: code ? ` (code ${code})` : '' },
      { text: ' in the English Language course examinations, assessing reading, writing, grammar, '
        + 'listening and speaking skills, on a scale of 0 to 20:' },
    ],
    rows: ['Student', 'Student code', 'Course', 'Period', 'Final average', 'Issued on'],
    average: (value) => `${value} out of 20`,
    locale: 'en-GB',
  },
};

const languageOf = (certificate) => (certificate.content?.language === 'en' ? 'en' : 'pt');
const labelsOf = (certificate) => LABELS[languageOf(certificate)];
const localizedModelOf = (certificate) => {
  const model = certificateModelOf(certificate.modelCode);
  return languageOf(certificate) === 'en' ? englishModelOf(model) : model;
};

// O modelo foi desenhado em 680 x 480; o PDF é A4 horizontal (297 x 210 mm). As declarações usam
// a mesma escala em A4 vertical (480 x 680 unidades).
const K = 297 / 680;
const LANDSCAPE = { w: 680, h: 480 };
const PORTRAIT = { w: 480, h: 680 };
const PT = (K * 72) / 25.4;
const u = (value) => value * K;
const FONT = 'times';

const TEAL = '#00425F';
const RED = '#F93B1D';
const DARK_RED = '#C42A12';
const GRAY = '#D9DCE0';
// Selo (badge) a azul
const BADGE = '#1F5FBF';
const BADGE_DARK = '#143D86';
const BADGE_RING = '#2F7DE1';

const RED_CORNER = { gray: GRAY, main: RED, dark: DARK_RED };
const BLUE_CORNER = { gray: GRAY, main: BADGE, dark: BADGE_DARK };

const rgb = (hex) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
const imageType = (data) => (data.startsWith('data:image/png') ? 'PNG'
  : data.startsWith('data:image/webp') ? 'WEBP' : 'JPEG');

const color = (doc, hex) => doc.setTextColor(...rgb(hex));

/** Desenha um caminho (M/L/C em unidades do modelo) com preenchimento. */
function shape(doc, fill, commands, scale = 1, flip = false, page = LANDSCAPE) {
  const point = (x, y) => {
    const px = flip ? page.w - x * scale : x * scale;
    const py = flip ? page.h - y * scale : y * scale;
    return [u(px), u(py)];
  };
  const segments = [];
  let current = null;
  let start = null;
  commands.forEach(([op, ...values]) => {
    if (op === 'M') {
      current = point(values[0], values[1]);
      start = current;
    } else if (op === 'L') {
      const next = point(values[0], values[1]);
      segments.push([next[0] - current[0], next[1] - current[1]]);
      current = next;
    } else if (op === 'C') {
      const a = point(values[0], values[1]);
      const b = point(values[2], values[3]);
      const c = point(values[4], values[5]);
      segments.push([
        a[0] - current[0], a[1] - current[1],
        b[0] - current[0], b[1] - current[1],
        c[0] - current[0], c[1] - current[1],
      ]);
      current = c;
    }
  });
  doc.setFillColor(...rgb(fill));
  doc.lines(segments, start[0], start[1], [1, 1], 'F', true);
}

/** Canto decorativo (cinzento, vermelho e faixa escura); `flip` roda 180° para o canto oposto. */
function corner(doc, scale, flip, page = LANDSCAPE, palette = RED_CORNER) {
  shape(doc, palette.gray, [['M', 0, 0], ['L', 255, 0], ['C', 135, 55, 40, 140, 0, 215]], scale, flip, page);
  shape(doc, palette.main, [['M', 0, 0], ['L', 230, 0], ['C', 120, 40, 30, 120, 0, 200]], scale, flip, page);
  shape(doc, palette.dark, [
    ['M', 230, 0], ['C', 120, 40, 30, 120, 0, 200], ['L', 0, 168],
    ['C', 40, 100, 120, 30, 190, 0],
  ], scale, flip, page);
}

/** Texto centrado com espaçamento entre letras (como no modelo). */
function spaced(doc, text, cx, y, size, spacing, style = 'bold') {
  doc.setFont(FONT, style);
  doc.setFontSize(size * PT);
  doc.setCharSpace(0);
  const total = doc.getTextWidth(text) + u(spacing) * text.length;
  doc.setCharSpace(u(spacing));
  doc.text(text, u(cx) - total / 2 + u(spacing) / 2, u(y));
  doc.setCharSpace(0);
}

function centered(doc, text, cx, y, size, style = 'normal') {
  doc.setFont(FONT, style);
  doc.setFontSize(size * PT);
  doc.text(text, u(cx), u(y), { align: 'center' });
}

function fitText(doc, text, size, maxWidth, style) {
  let current = size;
  doc.setFont(FONT, style);
  doc.setFontSize(current * PT);
  while (current > 14 && doc.getTextWidth(text) > u(maxWidth)) {
    current -= 1;
    doc.setFontSize(current * PT);
  }
  return current;
}

/** Quebra uma frase com partes a negrito em linhas e desenha-a (centrada, ou à esquerda de `cx`). */
function richParagraph(
  doc, segments, cx, y, maxWidth, size, lineHeight, align = 'center', draw = true,
) {
  const tokens = [];
  segments.forEach(({ text, bold }) => {
    String(text).split(/(\s+)/).filter(Boolean).forEach((part) => {
      tokens.push({ text: part, bold: Boolean(bold), space: /^\s+$/.test(part) });
    });
  });
  const measure = (token) => {
    doc.setFont(FONT, token.bold ? 'bold' : 'normal');
    doc.setFontSize(size * PT);
    return doc.getTextWidth(token.space ? ' ' : token.text);
  };
  const lines = [[]];
  let width = 0;
  tokens.forEach((token) => {
    const w = measure(token);
    if (token.space) {
      if (lines[lines.length - 1].length) {
        lines[lines.length - 1].push({ ...token, text: ' ', width: w });
        width += w;
      }
      return;
    }
    if (width + w > u(maxWidth) && lines[lines.length - 1].length) {
      const line = lines[lines.length - 1];
      while (line.length && line[line.length - 1].space) line.pop();
      lines.push([]);
      width = 0;
    }
    lines[lines.length - 1].push({ ...token, width: w });
    width += w;
  });
  if (!draw) return lines.length;
  lines.forEach((line, index) => {
    while (line.length && line[line.length - 1].space) line.pop();
    const total = line.reduce((sum, token) => sum + token.width, 0);
    let x = align === 'left' ? u(cx) : u(cx) - total / 2;
    line.forEach((token) => {
      doc.setFont(FONT, token.bold ? 'bold' : 'normal');
      doc.setFontSize(size * PT);
      doc.text(token.text, x, u(y + index * lineHeight));
      x += token.width;
    });
  });
  return lines.length;
}

function drawQr(doc, text, x, y, side) {
  const matrix = qrMatrix(text);
  const quiet = 1;
  const unit = u(side) / (matrix.length + quiet * 2);
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...rgb(TEAL));
  doc.setLineWidth(0.25);
  doc.rect(u(x), u(y), u(side), u(side), 'FD');
  doc.setFillColor(...rgb(TEAL));
  matrix.forEach((row, my) => row.forEach((dark, mx) => {
    if (dark) {
      doc.rect(u(x) + (mx + quiet) * unit, u(y) + (my + quiet) * unit, unit + 0.02, unit + 0.02, 'F');
    }
  }));
}

function footer(doc, certificate) {
  color(doc, '#555555');
  centered(
    doc,
    labelsOf(certificate).footer(certificate.number, toDisplayDate(certificate.content.issueDate)),
    340, 460, 11,
  );
}

/** Selo azul; `cx`/`cy` é o centro e `k` a escala (1 = tamanho do certificado). */
function seal(doc, year, cx = 340, cy = 372, k = 1) {
  const at = (dx, dy) => [u(cx + dx * k), u(cy + dy * k)];
  doc.setFillColor(...rgb(BADGE_DARK));
  [[-18, 24, 2, 24, -6, 66, -16, 56, -28, 62], [-2, 24, 18, 24, 28, 62, 16, 56, 6, 66]]
    .forEach(([ax, ay, bx, by, cxp, cyp, dx, dy, ex, ey]) => {
      const a = at(ax, ay);
      doc.lines([
        [(bx - ax) * k * K, (by - ay) * k * K], [(cxp - bx) * k * K, (cyp - by) * k * K],
        [(dx - cxp) * k * K, (dy - cyp) * k * K], [(ex - dx) * k * K, (ey - dy) * k * K],
      ], a[0], a[1], [1, 1], 'F', true);
    });
  doc.setDrawColor(...rgb(BADGE_RING));
  doc.setLineWidth(u(7 * k));
  doc.setLineDashPattern([u(4 * k), u(3 * k)], 0);
  doc.circle(u(cx), u(cy), u(38 * k), 'S');
  doc.setLineDashPattern([], 0);
  doc.setFillColor(...rgb(BADGE));
  doc.circle(u(cx), u(cy), u(34 * k), 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(u(1.2 * k));
  doc.circle(u(cx), u(cy), u(29 * k), 'S');
  color(doc, '#FFFFFF');
  spaced(doc, 'CACOIN', cx, cy - 2 * k, 11 * k, 0.5 * k);
  centered(doc, String(year), cx, cy + 14 * k, 12 * k, 'bold');
}

function front(doc, certificate, model, student, institution) {
  // Fundo primeiro: os cantos e o texto ficam por cima.
  doc.addImage(frontBackground, 'JPEG', 0, 0, u(LANDSCAPE.w), u(LANDSCAPE.h), 'certificate-bg', 'FAST');
  corner(doc, 1, false);
  corner(doc, 1, true);

  const { logo, slogan } = institution;
  if (logo) {
    try {
      const props = doc.getImageProperties(logo);
      const maxH = u(40);
      const maxW = u(130);
      const ratio = props.width / props.height;
      const h = Math.min(maxH, maxW / ratio);
      const w = h * ratio;
      doc.addImage(logo, imageType(logo), u(340) - w / 2, u(20), w, h, undefined, 'FAST');
    } catch {
      // logótipo ilegível: o certificado sai sem ele
    }
  }

  // Sob o logótipo: o nome fixo (negrito) e o lema da instituição (itálico, lido das definições).
  color(doc, TEAL);
  centered(doc, CERTIFICATE_INSTITUTION, 340, 76, 17, 'bold');
  if (slogan) {
    color(doc, '#555555');
    const sloganSize = fitText(doc, slogan, 12, 420, 'italic');
    doc.setFont(FONT, 'italic');
    doc.setFontSize(sloganSize * PT);
    doc.text(slogan, u(340), u(92), { align: 'center' });
  }

  color(doc, TEAL);
  spaced(doc, model.title, 340, 134, 38, 6);
  color(doc, '#555555');
  spaced(doc, model.subtitle, 340, 158, 14, 5, 'normal');

  // Dizeres fixos: vêm do sistema e não são editáveis.
  color(doc, '#444444');
  const sentence = (model.sentenceOf ?? certificateSentence)(
    certificate.content, certificate.finalAverage, student.name,
  );
  let size = 14;
  let lineHeight = 21;
  const probe = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  while (size > 9 && richParagraph(probe, sentence, 340, 0, 440, size, lineHeight) > 6) {
    size -= 0.5;
    lineHeight -= 0.7;
  }
  richParagraph(doc, sentence, 340, 204, 440, size, lineHeight);

  seal(doc, (certificate.content.issueDate || '').slice(0, 4) || new Date().getFullYear());

  // Assinaturas: Secretaria (esquerda) e Director Geral (direita), rótulo por cima da linha.
  color(doc, '#333333');
  spaced(doc, labelsOf(certificate).secretary, 190, 352, 11, 2);
  spaced(doc, labelsOf(certificate).director, 490, 352, 11, 2);
  doc.setDrawColor(51, 51, 51);
  doc.setLineWidth(0.2);
  doc.line(u(120), u(384), u(260), u(384));
  doc.line(u(420), u(384), u(560), u(384));
  color(doc, '#444444');
  centered(doc, `(${CERTIFICATE_DIRECTOR})`, 490, 400, 12);

  // O QR abre a página pública de consulta da credibilidade do certificado.
  drawQr(
    doc,
    publicPageUrl(`verify=certificate&code=${encodeURIComponent(certificate.number)}`),
    50, 416, 44,
  );
  footer(doc, certificate);
}

const wrap = (doc, text, size, maxWidth, style = 'normal') => {
  doc.setFont(FONT, style);
  doc.setFontSize(size * PT);
  return doc.splitTextToSize(text, u(maxWidth));
};

/** Introdução e tabela das notas dos exames; devolve a altura onde o conteúdo pode continuar. */
function examTable(doc, certificate, student) {
  color(doc, '#444444');
  const labels = labelsOf(certificate);
  const intro = labels.examIntro(student.name, student.code);
  const lines = richParagraph(doc, intro, 150, 140, 380, 12, 16, 'left');

  const left = 150;
  const width = 380;
  const split = 420; // início da coluna das notas
  const rowH = 24;
  const scores = certificate.content.examScores ?? {};
  const rows = ENGLISH_EXAMS.map(([code, label]) => {
    const raw = scores[code];
    const value = raw === undefined || raw === null || raw === ''
      ? '—' : Number(raw).toLocaleString(labels.locale, { maximumFractionDigits: 2 });
    // «Reading (Leitura)» → «Reading» na versão inglesa.
    return [languageOf(certificate) === 'en' ? label.replace(/\s*\(.*\)$/, '') : label, value];
  });
  const top = 140 + lines * 16;

  const cell = (text, x, y, style, align = 'left') => {
    doc.setFont(FONT, style);
    doc.setFontSize(12 * PT);
    doc.text(text, u(x), u(y), { align });
  };
  doc.setFillColor(...rgb(TEAL));
  doc.rect(u(left), u(top), u(width), u(rowH), 'F');
  color(doc, '#FFFFFF');
  cell(labels.exam, left + 12, top + 16, 'bold');
  cell(labels.mark, (split + left + width) / 2, top + 16, 'bold', 'center');

  rows.forEach(([label, value], index) => {
    const y = top + rowH * (index + 1);
    if (index % 2) {
      doc.setFillColor(242, 243, 245);
      doc.rect(u(left), u(y), u(width), u(rowH), 'F');
    }
    color(doc, '#333333');
    cell(label, left + 12, y + 16, 'normal');
    cell(value, (split + left + width) / 2, y + 16, 'bold', 'center');
  });

  const bottom = top + rowH * (rows.length + 1);
  doc.setDrawColor(190, 194, 199);
  doc.setLineWidth(0.2);
  for (let index = 1; index <= rows.length + 1; index += 1) {
    doc.line(u(left), u(top + rowH * index), u(left + width), u(top + rowH * index));
  }
  [left, split, left + width].forEach((x) => doc.line(u(x), u(top), u(x), u(bottom)));
  return bottom + 28;
}

function backPage(doc, certificate, model, student, first, queue) {
  const hasTopics = Boolean(model.topics?.length);
  corner(doc, 0.55, false);
  corner(doc, 0.55, true);
  // Modelos com conteúdos fixos (p. ex. Metodologias de Ensino): sem «Informações adicionais»,
  // só os conteúdos programáticos, no centro da página.
  let y = hasTopics ? 70 : 142;
  if (!hasTopics) {
    color(doc, TEAL);
    const labels = labelsOf(certificate);
    const heading = model.examTable ? labels.qualifications : labels.additional;
    spaced(doc, first ? heading : labels.remarks, 340, 92, 24, 3);
    color(doc, '#555555');
    centered(doc, labels.certificateNumber(certificate.number), 340, 112, 11);
  }
  if (hasTopics && first) {
    const blockHeight = queue.reduce((sum, item) => {
      if (item.kind === 'heading') return sum + 20;
      const topic = item.kind === 'topic';
      const lines = wrap(doc, item.text, topic ? 11 : 12, topic ? 366 : 380);
      return sum + lines.length * (topic ? 14 : 15) + (topic ? 5 : 8);
    }, 0);
    y = Math.max(70, (480 - blockHeight) / 2 + 6);
  }
  if (first && model.examTable) {
    y = examTable(doc, certificate, student);
  } else if (first && !hasTopics) {
    const labels = labelsOf(certificate);
    const english = languageOf(certificate) === 'en';
    const { courseName, period, issueDate } = certificate.content;
    const values = [
      student.name,
      student.code,
      english ? courseEn(courseName) : courseName,
      english ? periodEn(period) : period,
      labels.average(certificate.finalAverage),
      toDisplayDate(issueDate),
    ];
    const rows = labels.rows.map((label, index) => [label, values[index]])
      .filter(([, value]) => value);
    const rowGap = 21;
    rows.forEach(([label, value]) => {
      color(doc, '#555555');
      doc.setFont(FONT, 'bold');
      doc.setFontSize(11 * PT);
      doc.text(label.toUpperCase(), u(150), u(y));
      color(doc, '#333333');
      doc.setFont(FONT, 'normal');
      doc.setFontSize(12 * PT);
      doc.text(String(value), u(312), u(y));
      doc.setDrawColor(190, 194, 199);
      doc.setLineWidth(0.15);
      doc.setLineDashPattern([0.35, 0.8], 0);
      doc.line(u(150), u(y + 6), u(530), u(y + 6));
      doc.setLineDashPattern([], 0);
      y += rowGap;
    });
    y += 14;
  }

  // Fila de blocos: títulos de secção, conteúdos fixos do modelo e dizeres do administrador.
  const rest = [...queue];
  while (rest.length) {
    const item = rest[0];
    if (item.kind === 'heading') {
      // um título nunca fica sozinho no fim da página
      if (y + 20 + 20 > 440) break;
      color(doc, TEAL);
      spaced(doc, item.text, 340, y, 12, 3);
      y += 20;
    } else {
      const topic = item.kind === 'topic';
      const size = topic ? 11 : 12;
      const step = topic ? 14 : 15;
      const lines = wrap(doc, item.text, size, topic ? 366 : 380);
      const height = lines.length * step + (topic ? 5 : 8);
      if (y + height > 440) break;
      color(doc, '#444444');
      doc.setFont(FONT, 'normal');
      doc.setFontSize(size * PT);
      if (topic) doc.text('•', u(150), u(y));
      doc.text(lines, u(topic ? 164 : 150), u(y), { lineHeightFactor: step / size / 1.15 });
      y += height;
    }
    rest.shift();
  }
  footer(doc, certificate);
  return rest;
}

/**
 * Verso com os conteúdos do curso em duas colunas, sempre numa única página: a letra diminui
 * até tudo (incluindo os dizeres do administrador) caber.
 */
function programmeBackPage(doc, certificate, model, statements) {
  const labels = labelsOf(certificate);
  const { title, sections, skills } = model.programmeOf();
  const columns = [
    { x: 52, sections },
    { x: 355, sections: [skills] },
  ];
  const width = 273;
  const top = 92;
  const bottom = 442;

  // Desenha (ou só mede, com draw = false) e devolve a altura onde o conteúdo termina.
  const layout = (size, draw) => {
    const step = size * 1.2;
    const bullets = (items, x, y, maxWidth) => items.reduce((current, text) => {
      const lines = wrap(doc, text, size, maxWidth - 10);
      if (draw) {
        color(doc, '#444444');
        doc.text('•', u(x), u(current));
        lines.forEach((line, index) => doc.text(line, u(x + 10), u(current + index * step)));
      }
      return current + lines.length * step + 1;
    }, y);
    const heading = (text, x, y) => {
      if (draw) {
        color(doc, TEAL);
        doc.setFont(FONT, 'bold');
        doc.setFontSize((size + 1) * PT);
        doc.text(text, u(x), u(y));
      }
      return y + step + 2;
    };
    const columnEnd = Math.max(...columns.map((column) => column.sections.reduce(
      (y, section) => bullets(section.items, column.x, heading(section.title, column.x, y), width) + 5,
      top,
    )));
    if (!statements.length) return columnEnd;
    return bullets(statements, 52, heading(labels.statements, 52, columnEnd + 4), 576);
  };

  let size = 12;
  while (size > 6 && layout(size, false) > bottom) size -= 0.25;

  corner(doc, 0.45, false);
  corner(doc, 0.45, true);
  color(doc, TEAL);
  spaced(doc, title, 340, 48, 17, 2.5);
  color(doc, '#555555');
  centered(doc, labels.certificateNumber(certificate.number), 340, 66, 11);
  layout(size, true);
  footer(doc, certificate);
}

const backQueue = (model, statements, labels) => [
  ...(model.topics?.length
    ? [{ kind: 'heading', text: model.topicsTitle },
      ...model.topics.map((text) => ({ kind: 'topic', text }))]
    : []),
  ...(statements.length
    ? [{ kind: 'heading', text: labels.statements },
      ...statements.map((text) => ({ kind: 'statement', text }))]
    : []),
];

/** Declaração (A4 vertical, página única): cantos vermelho/azul, texto fixo e selo azul. */
function declarationPage(doc, certificate, model, student, institution) {
  corner(doc, 0.5, false, PORTRAIT, RED_CORNER);
  corner(doc, 0.5, true, PORTRAIT, BLUE_CORNER);
  const cx = 240;

  const { logo, slogan } = institution;
  if (logo) {
    try {
      const props = doc.getImageProperties(logo);
      const ratio = props.width / props.height;
      const h = Math.min(u(46), u(130) / ratio);
      const w = h * ratio;
      doc.addImage(logo, imageType(logo), u(cx) - w / 2, u(26), w, h, undefined, 'FAST');
    } catch {
      // logótipo ilegível: a declaração sai sem ele
    }
  }
  color(doc, TEAL);
  centered(doc, CERTIFICATE_INSTITUTION, cx, 96, 16, 'bold');
  if (slogan) {
    color(doc, '#555555');
    doc.setFont(FONT, 'italic');
    doc.setFontSize(12 * PT);
    doc.text(slogan, u(cx), u(112), { align: 'center' });
  }

  // Título com sublinhado vermelho (o curso vai por baixo, sem sublinhado).
  color(doc, TEAL);
  spaced(doc, model.title, cx, 150, 15, 1);
  doc.setFont(FONT, 'bold');
  doc.setFontSize(15 * PT);
  doc.setCharSpace(0);
  const titleWidth = doc.getTextWidth(model.title) / K + model.title.length;
  doc.setFillColor(...rgb(RED));
  doc.rect(u(cx - titleWidth / 2), u(157), u(titleWidth), u(2.4), 'F');
  color(doc, TEAL);
  centered(doc, model.subtitle, cx, 194, 20, 'bold');
  color(doc, '#555555');
  centered(doc, labelsOf(certificate).number(certificate.number), cx, 218, 12);

  // Texto: blocos (parágrafo, título, item, data); o texto longo continua na página seguinte.
  const compact = Boolean(model.compact);
  const size = compact ? 10.5 : 12;
  const step = compact ? 13.5 : 18;
  const gap = compact ? 6 : 14;
  const textLimit = 600;
  let firstPage = true;
  const newPage = () => {
    doc.addPage();
    corner(doc, 0.5, false, PORTRAIT, RED_CORNER);
    corner(doc, 0.5, true, PORTRAIT, BLUE_CORNER);
    firstPage = false;
    return 90;
  };
  color(doc, TEAL);
  let y = compact ? 244 : 252;
  declarationParagraphs(model, student.name, certificate).forEach((block) => {
    const { kind = 'p', segments } = Array.isArray(block) ? { segments: block } : block;
    const bullet = kind === 'bullet';
    const isCentered = block.align === 'center';
    const x = isCentered ? cx : bullet ? 74 : 56;
    const width = bullet ? 350 : 368;
    const align = isCentered ? 'center' : 'left';
    const before = (kind === 'heading' ? 4 : 0) + (block.before ?? 0) * step;
    const lines = richParagraph(doc, segments, x, y, width, size, step, align, false);
    if (y + before + (lines - 1) * step > textLimit) y = newPage();
    y += before;
    color(doc, TEAL);
    if (bullet) {
      doc.setFont(FONT, 'normal');
      doc.setFontSize(size * PT);
      doc.text('•', u(62), u(y));
    }
    richParagraph(doc, segments, x, y, width, size, step, align);
    y += lines * step + (kind === 'heading' || bullet ? 1 : gap);
  });

  // Assinaturas: rótulo por cima da linha, nome só do Director Geral.
  let base = Math.max(y + 20, firstPage ? 540 : 0);
  if (base > 545) {
    base = newPage() + 20;
  }
  color(doc, '#333333');
  spaced(doc, labelsOf(certificate).secretary, 125, base, 11, 2);
  spaced(doc, labelsOf(certificate).director, 355, base, 11, 2);
  doc.setDrawColor(51, 51, 51);
  doc.setLineWidth(0.2);
  doc.line(u(60), u(base + 26), u(190), u(base + 26));
  doc.line(u(290), u(base + 26), u(420), u(base + 26));
  color(doc, '#444444');
  centered(doc, `(${CERTIFICATE_DIRECTOR})`, 355, base + 42, 12);

  seal(doc, (certificate.content.issueDate || '').slice(0, 4) || new Date().getFullYear(),
    cx, base + 60, 0.62);
  drawQr(
    doc,
    publicPageUrl(`verify=certificate&code=${encodeURIComponent(certificate.number)}`),
    40, base + 76, 44,
  );
  if (!compact) {
    color(doc, '#555555');
    centered(doc, labelsOf(certificate).issued(toDisplayDate(certificate.content.issueDate)), cx, base + 130, 11);
  }
}

/**
 * Certificado em PDF (A4 horizontal, Times New Roman): página 1 com o modelo desenhado e
 * página 2 com as informações adicionais, os conteúdos fixos do modelo (se tiver) e os dizeres
 * acrescentados pelo administrador.
 */
export function buildCertificatePdf(certificate, source = {}) {
  // Na versão inglesa, o lema predefinido (também quando não há lema definido no diploma) é traduzido.
  const fallback = isDiploma(certificateModelOf(certificate.modelCode))
    ? 'Quem Investe no Conhecimento, Investe no Futuro' : source.slogan;
  const institution = languageOf(certificate) === 'en'
    ? { ...source, slogan: mottoEn(source.slogan || fallback) } : source;
  const model = localizedModelOf(certificate);
  const student = { name: certificate.studentName, code: certificate.studentCode };
  if (isDiploma(model)) {
    return buildDiplomaPdf(certificate, institution, {
      qr: (doc, text, x, y, side) => drawQr(doc, text, x / K, y / K, side / K),
      issuedOn: languageOf(certificate) === 'en'
        ? longDateEn(certificate.content.issueDate) : longDate(certificate.content.issueDate),
      english: languageOf(certificate) === 'en',
      course: courseEn(certificate.content.courseName),
      level: levelEn(certificate.content.levelName),
      director: CERTIFICATE_DIRECTOR,
      verifyUrl: publicPageUrl(`verify=certificate&code=${encodeURIComponent(certificate.number)}`),
    });
  }
  if (isDeclaration(model)) {
    const declaration = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    declaration.setProperties({ title: `${model.name} ${certificate.number}` });
    declarationPage(declaration, certificate, model, student, institution);
    return declaration;
  }
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title: `${model.name} ${certificate.number}` });
  front(doc, certificate, model, student, institution);
  if (model.programmeOf) {
    doc.addPage();
    programmeBackPage(doc, certificate, model, certificate.content.statements ?? []);
    return doc;
  }
  let remaining = backQueue(model, certificate.content.statements ?? [], labelsOf(certificate));
  let first = true;
  do {
    doc.addPage();
    remaining = backPage(doc, certificate, model, student, first, remaining);
    first = false;
  } while (remaining.length);
  return doc;
}

export const certificatePreviewUrl = (certificate, institution) => (
  URL.createObjectURL(buildCertificatePdf(certificate, institution).output('blob'))
);

const fileSafe = (value) => String(value ?? '')
  .replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Diploma: {número}-{número do estudante}-{estudante}. Certificado: {número}-{estudante}-{modelo}. Declaração: {número}-{código do estudante}-
 * {estudante}-{modelo}.
 */
export const certificateFileName = (certificate) => {
  const model = localizedModelOf(certificate);
  if (isDiploma(model)) {
    // {número do diploma}-{número do estudante}-{nome}, p. ex. DH000001-202601-Edson Matessane.pdf
    const studentNumber = String(certificate.studentCode ?? '').replace(/^CACOIN/i, '');
    return `${[certificate.number, studentNumber, certificate.studentName]
      .map(fileSafe).filter(Boolean).join('-')}.pdf`;
  }
  const parts = isDeclaration(model)
    ? [certificate.number, certificate.studentCode, certificate.studentName, model.name]
    : [certificate.number, certificate.studentName, model.name];
  return `${parts.map(fileSafe).filter(Boolean).join('-')}.pdf`;
};

export function downloadCertificatePdf(certificate, institution) {
  const doc = buildCertificatePdf(certificate, institution);
  downloadFile(doc.output('blob'), certificateFileName(certificate), 'application/pdf');
}
