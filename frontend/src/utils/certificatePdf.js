import { jsPDF } from 'jspdf';
import { downloadFile } from './dataExport';
import { toDisplayDate } from './date';
import { qrMatrix } from './qrcode';
import {
  CERTIFICATE_DIRECTOR,
  CERTIFICATE_INSTITUTION,
  certificateModelOf,
  certificateSentence,
} from './certificateModels';

// O modelo foi desenhado em 680 x 480; o PDF é A4 horizontal (297 x 210 mm).
const K = 297 / 680;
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

const rgb = (hex) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
const imageType = (data) => (data.startsWith('data:image/png') ? 'PNG'
  : data.startsWith('data:image/webp') ? 'WEBP' : 'JPEG');

const color = (doc, hex) => doc.setTextColor(...rgb(hex));

/** Desenha um caminho (M/L/C em unidades do modelo) com preenchimento. */
function shape(doc, fill, commands, scale = 1, flip = false) {
  const point = (x, y) => {
    const px = flip ? 680 - x * scale : x * scale;
    const py = flip ? 480 - y * scale : y * scale;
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
function corner(doc, scale, flip) {
  shape(doc, GRAY, [['M', 0, 0], ['L', 255, 0], ['C', 135, 55, 40, 140, 0, 215]], scale, flip);
  shape(doc, RED, [['M', 0, 0], ['L', 230, 0], ['C', 120, 40, 30, 120, 0, 200]], scale, flip);
  shape(doc, DARK_RED, [
    ['M', 230, 0], ['C', 120, 40, 30, 120, 0, 200], ['L', 0, 168],
    ['C', 40, 100, 120, 30, 190, 0],
  ], scale, flip);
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

/** Quebra uma frase com partes a negrito em linhas e desenha-a centrada. */
function richParagraph(doc, segments, cx, y, maxWidth, size, lineHeight) {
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
  lines.forEach((line, index) => {
    while (line.length && line[line.length - 1].space) line.pop();
    const total = line.reduce((sum, token) => sum + token.width, 0);
    let x = u(cx) - total / 2;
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
    `N.º ${certificate.number} · Emitido em ${toDisplayDate(certificate.content.issueDate)}`,
    340, 460, 11,
  );
}

function seal(doc, year) {
  const cx = u(340);
  const cy = u(372);
  doc.setFillColor(...rgb(BADGE_DARK));
  [[322, 396, 342, 396, 334, 438, 324, 428, 312, 434], [338, 396, 358, 396, 368, 434, 356, 428, 346, 438]]
    .forEach(([ax, ay, bx, by, cxp, cyp, dx, dy, ex, ey]) => {
      doc.lines([
        [u(bx - ax), u(by - ay)], [u(cxp - bx), u(cyp - by)],
        [u(dx - cxp), u(dy - cyp)], [u(ex - dx), u(ey - dy)],
      ], u(ax), u(ay), [1, 1], 'F', true);
    });
  doc.setDrawColor(...rgb(BADGE_RING));
  doc.setLineWidth(u(7));
  doc.setLineDashPattern([u(4), u(3)], 0);
  doc.circle(cx, cy, u(38), 'S');
  doc.setLineDashPattern([], 0);
  doc.setFillColor(...rgb(BADGE));
  doc.circle(cx, cy, u(34), 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(u(1.2));
  doc.circle(cx, cy, u(29), 'S');
  color(doc, '#FFFFFF');
  spaced(doc, 'CACOIN', 340, 370, 11, 0.5);
  centered(doc, String(year), 340, 386, 12, 'bold');
}

function front(doc, certificate, model, student, institution) {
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
  const sentence = certificateSentence(certificate.content, certificate.finalAverage, student.name);
  let size = 14;
  let lineHeight = 21;
  const probe = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  while (size > 9 && richParagraph(probe, sentence, 340, 0, 440, size, lineHeight) > 6) {
    size -= 0.5;
    lineHeight -= 0.7;
  }
  richParagraph(doc, sentence, 340, 204, 440, size, lineHeight);

  seal(doc, (certificate.content.issueDate || '').slice(0, 4) || new Date().getFullYear());

  // Assinaturas: SECRETARIA (esquerda) e DIRECTOR GERAL (direita), rótulo por cima da linha.
  color(doc, '#333333');
  spaced(doc, 'SECRETARIA', 190, 352, 11, 2);
  spaced(doc, 'DIRECTOR GERAL', 490, 352, 11, 2);
  doc.setDrawColor(51, 51, 51);
  doc.setLineWidth(0.2);
  doc.line(u(120), u(384), u(260), u(384));
  doc.line(u(420), u(384), u(560), u(384));
  color(doc, '#444444');
  centered(doc, `(${CERTIFICATE_DIRECTOR})`, 490, 400, 12);

  // O QR abre a página pública de consulta da credibilidade do certificado.
  drawQr(
    doc,
    `${window.location.origin}/?verify=certificate&code=${encodeURIComponent(certificate.number)}`,
    50, 416, 44,
  );
  footer(doc, certificate);
}

const wrap = (doc, text, size, maxWidth, style = 'normal') => {
  doc.setFont(FONT, style);
  doc.setFontSize(size * PT);
  return doc.splitTextToSize(text, u(maxWidth));
};

function backPage(doc, certificate, student, first, statements) {
  corner(doc, 0.55, false);
  corner(doc, 0.55, true);
  color(doc, TEAL);
  spaced(doc, first ? 'INFORMAÇÕES ADICIONAIS' : 'OBSERVAÇÕES', 340, 92, 24, 3);
  color(doc, '#555555');
  centered(doc, `Certificado N.º ${certificate.number}`, 340, 112, 11);

  let y = 142;
  if (first) {
    const rows = [
      ['Estudante', student.name],
      ['Código de estudante', student.code],
      ['Curso', certificate.content.courseName],
      ['Período', certificate.content.period],
      ['Média final', `${certificate.finalAverage} valores`],
      ['Emitido em', toDisplayDate(certificate.content.issueDate)],
    ].filter(([, value]) => value);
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
      y += 21;
    });
    y += 14;
  }

  const rest = [...statements];
  if (rest.length) {
    color(doc, TEAL);
    spaced(doc, 'DIZERES', 340, y, 12, 3);
    y += 20;
  }
  while (rest.length) {
    const lines = wrap(doc, rest[0], 12, 380);
    const height = lines.length * 15 + 8;
    if (y + height > 440) break;
    color(doc, '#444444');
    doc.setFont(FONT, 'normal');
    doc.setFontSize(12 * PT);
    doc.text(lines, u(150), u(y), { lineHeightFactor: 15 / 12 / 1.15 });
    y += height;
    rest.shift();
  }
  footer(doc, certificate);
  return rest;
}

/**
 * Certificado em PDF (A4 horizontal, Times New Roman): página 1 com o modelo desenhado e
 * página 2 com as informações adicionais e os dizeres acrescentados pelo administrador.
 */
export function buildCertificatePdf(certificate, institution = {}) {
  const model = certificateModelOf(certificate.modelCode);
  const student = { name: certificate.studentName, code: certificate.studentCode };
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title: `${model.name} ${certificate.number}` });
  front(doc, certificate, model, student, institution);
  let remaining = certificate.content.statements ?? [];
  let first = true;
  do {
    doc.addPage();
    remaining = backPage(doc, certificate, student, first, remaining);
    first = false;
  } while (remaining.length);
  return doc;
}

export const certificatePreviewUrl = (certificate, institution) => (
  URL.createObjectURL(buildCertificatePdf(certificate, institution).output('blob'))
);

export function downloadCertificatePdf(certificate, institution) {
  const doc = buildCertificatePdf(certificate, institution);
  downloadFile(doc.output('blob'), `certificado-${certificate.number}.pdf`, 'application/pdf');
}
