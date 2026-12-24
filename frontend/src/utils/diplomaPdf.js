import { jsPDF } from 'jspdf';
import background from '../assets/diploma-honra-bg.jpg?inline';

// Diploma de Honra: A4 horizontal (297 x 210 mm), Times New Roman, sobre o desenho definitivo.
const CENTER = 148.5;
const TEAL = '#00425F';
const RED = '#F93B1D';
const DARK_RED = '#C42A12';
const TEXT = '#1F2D36';

/** Lema usado quando o sistema não tem um definido. */
const DEFAULT_MOTTO = 'Quem Investe no Conhecimento, Investe no Futuro';

const imageType = (data) => (data.startsWith('data:image/png') ? 'PNG'
  : data.startsWith('data:image/webp') ? 'WEBP' : 'JPEG');

function write(doc, text, x, y, size, color = TEXT, style = 'normal', align = 'center') {
  doc.setFont('times', style);
  doc.setFontSize(size);
  doc.setTextColor(color);
  doc.text(text, x, y, { align });
}

/** Reduz o tamanho até o texto caber na largura (nomes com muitos apelidos). */
function fit(doc, text, size, maxWidth, style = 'bold') {
  let current = size;
  doc.setFont('times', style);
  doc.setFontSize(current);
  while (current > 12 && doc.getTextWidth(text) > maxWidth) {
    current -= 0.5;
    doc.setFontSize(current);
  }
  return current;
}

/** Parágrafo centrado com partes a negrito; devolve a linha de base seguinte. */
function paragraph(doc, segments, y, maxWidth, size, lineHeight) {
  doc.setFontSize(size);
  const measure = (text, bold) => {
    doc.setFont('times', bold ? 'bold' : 'normal');
    return doc.getTextWidth(text);
  };
  const lines = [[]];
  let width = 0;
  segments.forEach(({ text, bold }) => {
    text.split(/\s+/).filter(Boolean).forEach((word) => {
      // A pontuação que começa um segmento fica colada à palavra anterior.
      const glued = /^[.,;:]/.test(word);
      const space = lines[lines.length - 1].length && !glued ? measure(' ', false) : 0;
      const wordWidth = measure(word, bold);
      if (width + space + wordWidth > maxWidth && lines[lines.length - 1].length && !glued) {
        lines.push([{ word, bold, gap: 0, width: wordWidth }]);
        width = wordWidth;
        return;
      }
      lines[lines.length - 1].push({ word, bold, gap: space, width: wordWidth });
      width += space + wordWidth;
    });
  });
  lines.forEach((line, index) => {
    let x = CENTER - line.reduce((sum, item) => sum + item.gap + item.width, 0) / 2;
    line.forEach((item) => {
      x += item.gap;
      doc.setFont('times', item.bold ? 'bold' : 'normal');
      doc.setTextColor(TEXT);
      doc.text(item.word, x, y + index * lineHeight);
      x += item.width;
    });
  });
  return y + lines.length * lineHeight;
}

function portugueseBody(doc, content) {
  const { courseName, levelName } = content;
  const course = levelName ? `${courseName} – Nível ${levelName.replace(/^n[ií]vel[\s:-]*/i, '')}`
    : courseName;
  // «no curso de Informática»; se o nome já começa por «Curso», não se repete.
  const training = /^curso\b/i.test(courseName ?? '') ? course : `curso de ${course}`;
  let y = paragraph(doc, [
    { text: 'A' },
    { text: 'CACOIN TRAINING CENTER', bold: true },
    { text: ', no exercício da sua missão de promoção da excelência académica e valorização do mérito, confere o presente Diploma de Honra ao formando acima identificado, em reconhecimento pelo seu notável desempenho académico, dedicação, disciplina e elevado sentido de responsabilidade demonstrados ao longo da sua formação no' },
    { text: training, bold: true },
    { text: '.' },
  ], 106, 210, 14, 6.6);
  y = paragraph(doc, [{
    text: 'Esta distinção constitui um reconhecimento público do seu empenho, compromisso com a aprendizagem e percurso de excelência, servindo de testemunho do mérito alcançado.',
  }], y + 3, 210, 14, 6.6);
  write(doc, 'Por mérito, dedicação e excelência, é-lhe atribuída a presente distinção.',
    CENTER, y + 5, 14, TEAL, 'bolditalic');
}

function englishBody(doc, courseName, level) {
  const course = level ? `${courseName} – Level ${level}` : courseName;
  let y = paragraph(doc, [
    { text: 'CACOIN TRAINING CENTER', bold: true },
    { text: ', in pursuit of its mission to promote academic excellence and recognise merit, confers this Diploma of Honour upon the trainee named above, in recognition of the outstanding academic performance, dedication, discipline and high sense of responsibility demonstrated throughout the training in the course of' },
    { text: course, bold: true },
    { text: '.' },
  ], 106, 210, 14, 6.6);
  y = paragraph(doc, [{
    text: 'This distinction is a public recognition of commitment, dedication to learning and a path of excellence, and stands as testimony to the merit achieved.',
  }], y + 3, 210, 14, 6.6);
  write(doc, 'For merit, dedication and excellence, this distinction is hereby awarded.',
    CENTER, y + 5, 14, TEAL, 'bolditalic');
}

/**
 * Desenha o Diploma de Honra (página única). `qr` desenha o código QR, `issuedOn` é a data por
 * extenso e `director` o nome de quem assina.
 */
export function buildDiplomaPdf(certificate, institution, {
  qr, issuedOn, director, verifyUrl, english = false, course: courseInEnglish, level,
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({
    title: `${english ? 'Diploma of Honour' : 'Diploma de Honra'} ${certificate.number}`,
  });
  doc.addImage(background, 'JPEG', 0, 0, 297, 210, 'diploma-bg', 'FAST');

  const { logo, slogan, name } = institution;
  let logoDrawn = false;
  if (logo) {
    try {
      const props = doc.getImageProperties(logo);
      const ratio = props.width / props.height;
      const height = Math.min(32, 52 / ratio);
      doc.addImage(logo, imageType(logo), CENTER - (height * ratio) / 2, 9, height * ratio, height,
        undefined, 'FAST');
      logoDrawn = true;
    } catch {
      // logótipo ilegível: escreve-se o nome da instituição
    }
  }
  if (!logoDrawn) write(doc, name || 'Cacoin Training Center', CENTER, 28, 22, TEAL, 'bold');

  const motto = slogan || DEFAULT_MOTTO;
  write(doc, motto, CENTER, 49, fit(doc, motto, 13, 150, 'italic'), TEAL, 'italic');
  write(doc, english ? 'DIPLOMA OF HONOUR' : 'DIPLOMA DE HONRA', CENTER, 66, 38, TEAL, 'bold');
  write(doc, english ? 'Awarded to' : 'Conferido a', CENTER, 77, 13, '#4A5A66');

  const student = String(certificate.studentName ?? '').toLocaleUpperCase('pt-MZ');
  write(doc, student, CENTER, 90, fit(doc, student, 24, 200), DARK_RED, 'bold');
  doc.setDrawColor(RED);
  doc.setLineWidth(0.5);
  doc.line(CENTER - 61, 94, CENTER + 61, 94);

  if (english) englishBody(doc, courseInEnglish, certificate.content.levelName ? level : '');
  else portugueseBody(doc, certificate.content);

  write(doc, issuedOn, CENTER, 186, 13);
  write(doc, english ? 'General Director' : 'Director Geral', 238, 171, 13, TEAL, 'bold');
  doc.setDrawColor(TEXT);
  doc.setLineWidth(0.3);
  doc.line(206, 185, 270, 185);
  write(doc, `(${director})`, 238, 191, 13);

  qr(doc, verifyUrl, 20, 160, 28);
  write(doc, `${english ? 'No.' : 'N.º'} ${certificate.number}`, 34, 194, 11, TEAL, 'bold');
  return doc;
}
