import { jsPDF } from 'jspdf';
import { getWelcomeLetter } from '../services/api';
import { longDate, todayIso } from './certificateModels';
import { drawReportFooter, singleLine } from './dataExport';
import { loadReportHeader } from './reportHeader';
import { websiteLabel } from './website';

/** Textos por omissão do sistema (estudante); o administrador pode alterá-los em Relatórios › Welcome Letter. */
export const DEFAULT_WELCOME_TEXTS = {
  title: 'Welcome Letter',
  salutation: 'Caro(a) estudante',
  body: 'É com enorme satisfação que lhe damos as boas-vindas à {instituicao}. A sua inscrição foi '
    + 'registada com sucesso e passa, a partir de hoje, a integrar a nossa comunidade académica. '
    + 'Contamos com o seu empenho, assiduidade e respeito pelas normas da instituição, e '
    + 'asseguramos-lhe o nosso acompanhamento. Desejamos-lhe os maiores sucessos na sua formação.',
  accessTitle: 'Informações de Acesso ao Portal',
  accessText: 'Foi criada a sua conta no portal do estudante, onde poderá consultar os seus cursos, '
    + 'pagamentos, notas, presenças e avisos. Aceda a {portal} com as seguintes credenciais iniciais:',
  passwordText: 'Por razões de segurança, deve alterar a palavra-passe inicial logo no primeiro '
    + 'acesso. A sua palavra-passe é pessoal e intransmissível. A nova palavra-passe deve cumprir os '
    + 'seguintes critérios:',
  signature: 'Secretaria',
};

const staffAccess = (label) => 'Foi criada a sua conta no sistema da instituição, onde poderá '
  + `${label} Aceda a {portal} com as seguintes credenciais iniciais:`;

const staffBody = 'É com enorme satisfação que lhe damos as boas-vindas à {instituicao}. O seu registo '
  + 'foi concluído com sucesso e passa, a partir de hoje, a integrar a nossa equipa. Contamos com o '
  + 'seu profissionalismo, assiduidade e respeito pelas normas da instituição, e asseguramos-lhe o '
  + 'nosso apoio. Desejamos-lhe os maiores sucessos no exercício das suas funções.';

/** Um modelo por destinatário; os restantes textos são os mesmos da carta do estudante. */
export const welcomeDefaults = (audience = 'STUDENT') => {
  if (audience === 'TEACHER') {
    return {
      ...DEFAULT_WELCOME_TEXTS,
      salutation: 'Caro(a) professor(a)',
      body: staffBody,
      accessTitle: 'Informações de Acesso ao Sistema',
      accessText: staffAccess('consultar as suas turmas, presenças, avaliações e avisos.'),
    };
  }
  if (audience === 'STAFF') {
    return {
      ...DEFAULT_WELCOME_TEXTS,
      salutation: 'Caro(a) funcionário(a)',
      body: staffBody,
      accessTitle: 'Informações de Acesso ao Sistema',
      accessText: staffAccess('realizar as suas tarefas e consultar presenças e avisos.'),
    };
  }
  return DEFAULT_WELCOME_TEXTS;
};

/** Palavra-passe inicial, como a calcula o servidor: o telefone, sem espaços e sem +258. */
export const initialPasswordOf = (...phones) => {
  const phone = phones.find((value) => String(value ?? '').trim());
  let digits = String(phone ?? '').replace(/\D/g, '');
  if (digits.startsWith('258') && digits.length > 9) digits = digits.slice(3);
  return digits;
};

const withDefaults = (audience, texts = {}) => Object.fromEntries(
  Object.entries(welcomeDefaults(audience)).map(([key, value]) => [key, texts[key] || value]),
);

const criteria = (rules) => (rules ? [
  `Ter no máximo ${rules.maxLength} caracteres;`,
  `Ter pelo menos ${rules.minDigits} dígito(s);`,
  `Ter pelo menos ${rules.minSpecial} carácter(es) especial(is), por exemplo ! @ # $ %;`,
  `Ter no máximo ${rules.maxUppercase} letra(s) maiúscula(s).`,
] : []);

/** Cabeçalho centrado, corpo, acesso ao portal, data e assinatura (A4, uma página). */
export function buildWelcomeLetter({ student, header, texts, passwordRules, audience }) {
  const { profile, footer, logo } = header;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const center = 105;
  const margin = 20;
  const width = 170;
  const content = withDefaults(audience, texts);
  const institution = profile.institutionName || 'nossa instituição';
  const fill = (value) => value
    .replaceAll('{instituicao}', institution)
    .replaceAll('{estudante}', student.name)
    .replaceAll('{portal}', websiteLabel(window.location.origin));
  doc.setProperties({ title: `${content.title} ${student.code}` });

  let y = 10;
  const write = (text, size, style = 'normal', x = center, align = 'center') => {
    doc.setFont('times', style);
    doc.setFontSize(size);
    doc.text(text, x, y, { align });
  };
  const paragraph = (text, gap = 3) => {
    doc.setFont('times', 'normal');
    doc.setFontSize(11.5);
    const lines = doc.splitTextToSize(fill(text), width);
    doc.text(lines, margin, y);
    y += lines.length * 5.2 + gap;
  };

  if (logo) {
    try {
      const props = doc.getImageProperties(logo);
      const ratio = props.width / props.height;
      const height = Math.min(22, 55 / ratio);
      const type = logo.startsWith('data:image/png') ? 'PNG'
        : logo.startsWith('data:image/webp') ? 'WEBP' : 'JPEG';
      doc.addImage(logo, type, center - (height * ratio) / 2, y, height * ratio, height,
        undefined, 'FAST');
      y += height + 6;
    } catch {
      y += 4;
    }
  }
  doc.setTextColor('#19232D');
  write(singleLine(profile.institutionName || 'Nome da Instituição'), 15, 'bold');
  [
    [profile.institutionSlogan, 'italic'],
    [profile.institutionAddress && `Endereço: ${profile.institutionAddress}`],
    [profile.institutionPrimaryPhone && `Contacto: ${profile.institutionPrimaryPhone}`],
    [profile.institutionEmail && `Email: ${profile.institutionEmail}`],
    [profile.institutionWebsite && `Website: ${websiteLabel(profile.institutionWebsite)}`],
  ].forEach(([text, style]) => {
    if (!text) return;
    y += 5;
    write(singleLine(text), 11, style);
  });
  y += 4;
  doc.setLineWidth(0.4);
  doc.line(margin, y, margin + width, y);

  y += 11;
  write(content.title, 17, 'bold');
  y += 11;
  const salutation = `${content.salutation} `;
  write(salutation, 11.5, 'normal', margin, 'left');
  const offset = doc.getTextWidth(salutation);
  doc.setFont('times', 'bold');
  const name = doc.splitTextToSize(`${student.name},`, width - offset);
  doc.text(name, margin + offset, y);
  y += name.length * 5.2 + 4;
  paragraph(content.body, 7);

  write(content.accessTitle, 14, 'bold', margin, 'left');
  y += 8;
  paragraph(content.accessText, 4);
  [
    ['Código de utilizador', student.code],
    ['Palavra-passe inicial',
      student.password || 'o número de telefone indicado no registo, sem o prefixo +258'],
  ].forEach(([label, value]) => {
    const prefix = `${label}: `;
    write(prefix, 12, 'normal', margin + 6, 'left');
    const start = margin + 6 + doc.getTextWidth(prefix);
    write(value, value.length > 25 ? 11 : 13, 'bold', start, 'left');
    y += 6.5;
  });
  y += 3;
  paragraph(content.passwordText, 2);
  criteria(passwordRules).forEach((item) => {
    doc.text('•', margin + 5, y);
    doc.text(item, margin + 10, y);
    y += 5.2;
  });
  if (passwordRules) {
    y += 3;
    paragraph(`Após ${passwordRules.maxAttempts} tentativas falhadas a conta é bloqueada; nesse `
      + 'caso, ou se se esquecer da palavra-passe, contacte a secretaria.');
  }

  // Data e assinatura: logo após o texto, sem tocar no rodapé.
  y += 8;
  if (y > 250) {
    doc.addPage();
    y = 30;
  }
  write(longDate(todayIso()), 11.5);
  y += 10;
  write(content.signature, 11.5, 'bold');
  y += 14;
  doc.setLineWidth(0.3);
  doc.line(center - 35, y, center + 35, y);

  if (footer) {
    for (let page = 1; page <= doc.getNumberOfPages(); page += 1) {
      doc.setPage(page);
      drawReportFooter(doc, footer, 210, 297);
    }
  }
  return doc;
}

/** Lê o cabeçalho e os textos actuais e devolve o PDF; `texts` permite pré-visualizar alterações. */
export async function createWelcomeLetter(student, texts, audience = 'STUDENT') {
  const [header, saved] = await Promise.all([
    loadReportHeader(),
    getWelcomeLetter(audience).catch(() => ({})),
  ]);
  return buildWelcomeLetter({
    student,
    header,
    texts: texts ?? saved.texts,
    passwordRules: saved.passwordRules,
    audience,
  });
}

export const welcomeLetterFileName = (student) => (
  `welcome-letter-${student.code}-${student.name}.pdf`.replace(/[\\/:*?"<>|]+/g, ' ')
);
