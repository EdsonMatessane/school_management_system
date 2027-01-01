import { logoKey, reportFooterKey } from './institution';
const escapeHtml = (value) => [...String(value ?? '')]
  .filter((character) => {
    const code = character.charCodeAt(0);
    return code === 9 || code === 10 || code === 13 || code >= 32;
  })
  .join('')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

const escapeXml = (value) => escapeHtml(value);

export function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function zipFiles(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;

  files.forEach(([filename, content]) => {
    const filenameBytes = encoder.encode(filename);
    const contentBytes = encoder.encode(content);
    const checksum = crc32(contentBytes);
    const localHeader = new Uint8Array(30 + filenameBytes.length);
    const localView = new DataView(localHeader.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0x0800, true);
    localView.setUint16(8, 0, true);
    localView.setUint32(14, checksum, true);
    localView.setUint32(18, contentBytes.length, true);
    localView.setUint32(22, contentBytes.length, true);
    localView.setUint16(26, filenameBytes.length, true);
    localHeader.set(filenameBytes, 30);
    localParts.push(localHeader, contentBytes);

    const centralHeader = new Uint8Array(46 + filenameBytes.length);
    const centralView = new DataView(centralHeader.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint32(16, checksum, true);
    centralView.setUint32(20, contentBytes.length, true);
    centralView.setUint32(24, contentBytes.length, true);
    centralView.setUint16(28, filenameBytes.length, true);
    centralView.setUint32(42, localOffset, true);
    centralHeader.set(filenameBytes, 46);
    centralParts.push(centralHeader);
    localOffset += localHeader.length + contentBytes.length;
  });

  const centralOffset = localOffset;
  const centralSize = centralParts.reduce((total, part) => total + part.length, 0);
  const endRecord = new Uint8Array(22);
  const endView = new DataView(endRecord.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, centralOffset, true);

  const zipBytes = new Uint8Array(localOffset + centralSize + endRecord.length);
  let position = 0;
  [...localParts, ...centralParts, endRecord].forEach((part) => {
    zipBytes.set(part, position);
    position += part.length;
  });
  return zipBytes;
}

function readReportConfiguration() {
  const profileValue = window.localStorage.getItem(schoolProfileKey());
  const profile = profileValue ? JSON.parse(profileValue) : {};
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
    throw new Error('Os dados da instituição estão num formato inválido.');
  }
  return {
    profile,
    footer: window.localStorage.getItem(reportFooterKey()) || '',
    logo: window.localStorage.getItem(logoKey()) || '',
  };
}

export function singleLine(value) {
  return String(value ?? '—').replace(/[\r\n\t]+/g, ' ').trim() || '—';
}

function pdfCellLines(column, row) {
  if (!column.multiline) return [singleLine(row[column.key])];
  const lines = String(row[column.key] ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return lines.length ? lines : ['—'];
}

function pdfColumnWidths(doc, columns, rows) {
  doc.setFontSize(12);
  return columns.map((column) => {
    const { label } = column;
    doc.setFont('times', 'normal');
    const widestBodyText = rows.reduce((widest, row) => {
      const width = Math.max(...pdfCellLines(column, row).map((line) => doc.getTextWidth(line)));
      return Math.max(widest, width);
    }, 0);
    doc.setFont('times', 'bold');
    const widestText = Math.max(widestBodyText, doc.getTextWidth(singleLine(label)));
    return Math.ceil(widestText + 4);
  });
}

export function drawReportHeader(doc, profile, logo, pageWidth) {
  const margin = 10;
  const logoSize = 18;
  const textX = logo ? margin + logoSize + 5 : margin;
  let textY = 8;

  if (logo) {
    const imageType = logo.startsWith('data:image/png')
      ? 'PNG'
      : logo.startsWith('data:image/webp') ? 'WEBP' : 'JPEG';
    doc.addImage(logo, imageType, margin, 6, logoSize, logoSize, undefined, 'FAST');
  }

  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.text(singleLine(profile.institutionName || 'Nome da Instituição'), textX, textY);
  textY += 5;

  doc.setFont('times', 'italic');
  doc.text(singleLine(profile.institutionSlogan || 'Slogan da instituição'), textX, textY);
  textY += 5;

  doc.setFont('times', 'normal');
  doc.text(`Endereço: ${singleLine(profile.institutionAddress)}`, textX, textY);
  textY += 5;
  doc.text(`Contacto: ${singleLine(profile.institutionPrimaryPhone)}`, textX, textY);
  textY += 5;
  const emailLine = `Email: ${singleLine(profile.institutionEmail)}`;
  doc.text(
    profile.institutionWebsite
      ? `${emailLine}  |  Website: ${singleLine(websiteLabel(profile.institutionWebsite))}`
      : emailLine,
    textX,
    textY,
  );

  const separatorY = 32;
  doc.setLineWidth(0.3);
  doc.line(margin, separatorY, pageWidth - margin, separatorY);
}

export function drawReportFooter(doc, footer, pageWidth, pageHeight) {
  const margin = 10;
  const separatorY = pageHeight - 17;
  doc.setLineWidth(0.3);
  doc.line(margin, separatorY, pageWidth - margin, separatorY);
  if (footer) {
    doc.setFont('times', 'normal');
    doc.setFontSize(12);
    const lines = doc.splitTextToSize(footer, pageWidth - margin * 2);
    doc.text(lines, margin, separatorY + 5);
  }
}

// Divide os estudantes por página para uma célula unida nunca ser cortada a meio.
/** Assinatura do Director Geral, ao centro, acima do rodapé. */
function drawDirectorSignature(doc, pageWidth, pageHeight) {
  const centre = pageWidth / 2;
  const centred = { align: 'center' };
  doc.setTextColor(25, 35, 45);
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.text('Director Geral', centre, pageHeight - 37, centred);
  doc.setDrawColor(25, 35, 45);
  doc.setLineWidth(0.3);
  doc.line(centre - 40, pageHeight - 27, centre + 40, pageHeight - 27);
  doc.setFont('times', 'normal');
  doc.text(`(${CERTIFICATE_DIRECTOR})`, centre, pageHeight - 21, centred);
}

function paginateGroups(groups, columns, available) {
  const lineHeight = (12 * 1.15 * 25.4) / 72;
  const rowHeight = (row) => (
    Math.max(...columns.map((column) => pdfCellLines(column, row).length)) * lineHeight + 3
  );
  const pages = [[]];
  let used = rowHeight({}); // cabeçalho da tabela
  const headerHeight = used;
  const newPage = () => {
    pages.push([]);
    used = headerHeight;
  };
  groups.forEach((group, groupIndex) => {
    const height = group.reduce((sum, row) => sum + rowHeight(row), 0);
    if (used + height > available && pages.at(-1).length) newPage();
    let part = { rows: [], groupIndex };
    pages.at(-1).push(part);
    group.forEach((row) => {
      // Só acontece quando um único estudante não cabe numa página inteira.
      if (used + rowHeight(row) > available && part.rows.length) {
        newPage();
        part = { rows: [], groupIndex };
        pages.at(-1).push(part);
      }
      part.rows.push(row);
      used += rowHeight(row);
    });
  });
  return pages;
}

function mergedBody(grouped, parts, columns) {
  return parts.flatMap(({ rows: group, groupIndex }) => group.map((row, rowIndex) => {
    const fill = groupIndex % 2 ? { fillColor: [241, 246, 251] } : {};
    return columns.flatMap((column) => {
      const content = pdfCellLines(column, row).join('\n');
      if (!canMerge(grouped, group, column.key)) {
        const halign = grouped.mergeKeys.has(column.key) ? 'center' : 'left';
        return [{ content, styles: { ...fill, halign } }];
      }
      if (rowIndex > 0) return [];
      return [{ content, rowSpan: group.length, styles: { ...fill, halign: 'center' } }];
    });
  }));
}

export function exportTableToPdf(options) {
  const { columns, filename, title, secondary, signature } = options;
  // Com assinatura, a tabela pára mais acima para não a tapar.
  const bottomMargin = signature ? 45 : 22;
  if (!options.rows.length) throw new Error('Não há dados para exportar.');
  const grouped = groupStudentRows(columns, options.rows, options.details);
  const rows = grouped?.rows ?? options.rows;
  const details = grouped?.details ?? options.details ?? [];
  const { profile, footer, logo } = readReportConfiguration();
  const measureDoc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const widths = pdfColumnWidths(measureDoc, columns, rows);
  const secondaryWidths = secondary
    ? pdfColumnWidths(measureDoc, secondary.columns, secondary.rows)
    : [];
  const sumWidths = (list) => list.reduce((sum, width) => sum + width, 0);
  const margins = 20;
  const pageWidth = Math.max(
    297,
    Math.ceil(Math.max(sumWidths(widths), sumWidths(secondaryWidths)) + margins),
  );
  const pageHeight = 210;
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [pageWidth, pageHeight],
    compress: true,
  });
  doc.setFont('times', 'normal');
  doc.setFontSize(12);
  doc.setProperties({ title });
  doc.setFont('times', 'bold');
  doc.text(singleLine(title), pageWidth / 2, 39, { align: 'center' });
  doc.setFont('times', 'normal');
  // Título centrado, linha de separação, detalhes alinhados à esquerda e nova linha.
  doc.setLineWidth(0.3);
  doc.line(10, 43, pageWidth - 10, 43);
  let blockEnd = 43;
  if (details.length) {
    details.forEach(({ label, value }, index) => {
      const caption = `${label}: `;
      const y = 49 + index * 6;
      doc.setFont('times', 'bold');
      doc.text(caption, 10, y);
      const captionWidth = doc.getTextWidth(caption);
      doc.setFont('times', 'normal');
      doc.text(singleLine(value), 10 + captionWidth, y);
    });
    blockEnd = 49 + (details.length - 1) * 6 + 4;
    doc.line(10, blockEnd, pageWidth - 10, blockEnd);
  }
  const tableTop = blockEnd + 5;

  const drawTable = (tableColumns, tableRows, tableWidths, startY) => {
    const settings = {
      head: [tableColumns.map(({ label }) => singleLine(label))],
      startY,
      margin: { top: tableTop, right: 10, bottom: bottomMargin, left: 10 },
      tableWidth: 'wrap',
      columnStyles: Object.fromEntries(tableWidths.map((cellWidth, index) => [index, { cellWidth }])),
      theme: 'grid',
      styles: {
        font: 'times',
        fontStyle: 'normal',
        fontSize: 12,
        cellPadding: 1.5,
        overflow: 'visible',
        valign: 'middle',
        lineColor: [170, 180, 190],
        lineWidth: 0.15,
        textColor: [25, 35, 45],
      },
      headStyles: {
        font: 'times',
        fontStyle: 'bold',
        fontSize: 12,
        fillColor: [5, 46, 94],
        textColor: [255, 255, 255],
        lineColor: [5, 46, 94],
      },
      alternateRowStyles: { fillColor: [241, 246, 251] },
      rowPageBreak: 'avoid',
      didDrawPage: () => {
        drawReportHeader(doc, profile, logo, pageWidth);
        drawReportFooter(doc, footer, pageWidth, pageHeight);
      },
    };

    if (grouped && tableRows === rows) {
      paginateGroups(grouped.groups, tableColumns, pageHeight - tableTop - bottomMargin)
        .forEach((parts, pageIndex) => {
          if (pageIndex) doc.addPage();
          autoTable(doc, {
            ...settings,
            startY: tableTop,
            alternateRowStyles: {},
            body: mergedBody(grouped, parts, tableColumns),
          });
        });
      return;
    }

    autoTable(doc, {
      ...settings,
      body: tableRows.map((row) => tableColumns.map((column) => pdfCellLines(column, row).join('\n'))),
    });
  };

  drawTable(columns, rows, widths, tableTop);
  if (secondary) {
    drawTable(secondary.columns, secondary.rows, secondaryWidths, doc.lastAutoTable.finalY + 8);
  }
  if (signature) {
    for (let page = 1; page <= doc.getNumberOfPages(); page += 1) {
      doc.setPage(page);
      drawDirectorSignature(doc, pageWidth, pageHeight);
    }
  }

  downloadFile(doc.output('arraybuffer'), `${filename}.pdf`, 'application/pdf');
}

const RECEIPT_RED = [200, 16, 46];
const HALF_PAGE = 148.5;

/** Desenha uma via a partir de `top` e devolve onde termina. `k` encolhe as tabelas. */
function drawReceiptCopy(doc, receipt, { profile, footer, logo }, verifyUrl, top, k) {
  const left = 8;
  const right = 202;
  const width = right - left;
  const textX = logo ? left + 21 : left;
  const text = (value, x, y, size, style = 'normal', options = undefined) => {
    doc.setFont('times', style);
    doc.setFontSize(size);
    doc.text(value, x, y, options);
  };

  if (logo) {
    const type = logo.startsWith('data:image/png')
      ? 'PNG'
      : logo.startsWith('data:image/webp') ? 'WEBP' : 'JPEG';
    doc.addImage(logo, type, left, top + 6, 18, 18, 'receipt-logo', 'FAST');
  }
  doc.setTextColor(25, 35, 45);
  text(singleLine(profile.institutionName || 'Nome da Instituição'), textX, top + 9, 11, 'bold');
  text(singleLine(profile.institutionSlogan || ''), textX, top + 13, 8, 'italic');
  text(`NUIT: ${singleLine(profile.institutionNuit)}`, textX, top + 16.5, 8);
  text(`Endereço: ${singleLine(profile.institutionAddress)}`, textX, top + 20, 8);
  text([
    `Contacto: ${singleLine(profile.institutionPrimaryPhone)}`,
    `Email: ${singleLine(profile.institutionEmail)}`,
    profile.institutionWebsite ? singleLine(websiteLabel(profile.institutionWebsite)) : '',
  ].filter(Boolean).join('  |  '), textX, top + 23.5, 8);

  const onRight = { align: 'right' };
  doc.setTextColor(...RECEIPT_RED);
  text(singleLine(receipt.title), right, top + 9, 12, 'bold', onRight);
  text(`Recibo N.º ${singleLine(receipt.number)}`, right, top + 13.5, 9, 'bold', onRight);
  doc.setTextColor(25, 35, 45);
  text(`Data de emissão: ${formatDate(receipt.issueDate)}`, right, top + 17, 8, 'normal', onRight);
  text(`Estado: ${singleLine(receipt.status)}`, right, top + 20.5, 8, 'normal', onRight);
  doc.setDrawColor(25, 35, 45);
  doc.setLineWidth(0.3);
  doc.line(left, top + 26, right, top + 26);

  // Como na pré-visualização: caixa cinzenta, só linhas horizontais e vermelho sob o cabeçalho.
  const base = {
    theme: 'plain',
    tableLineColor: [200, 208, 216],
    tableLineWidth: 0.15,
    margin: { left, right: 210 - right, top: 8, bottom: 8 },
    styles: {
      font: 'times',
      fontSize: 8 * k,
      cellPadding: 0.8 * k,
      textColor: [25, 35, 45],
      lineColor: [200, 208, 216],
      lineWidth: { bottom: 0.15 },
    },
    headStyles: {
      fontStyle: 'bold',
      fillColor: false,
      textColor: RECEIPT_RED,
      lineColor: RECEIPT_RED,
      lineWidth: { bottom: 0.5 },
    },
  };
  const gap = 2.5 * k;
  let y = top + 28;

  // Secções lado a lado, duas por linha.
  const half = (width - 3) / 2;
  for (let index = 0; index < receipt.sections.length; index += 2) {
    const ends = receipt.sections.slice(index, index + 2).map((section, column) => {
      const x = left + column * (half + 3);
      autoTable(doc, {
        ...base,
        startY: y,
        margin: { ...base.margin, left: x, right: 210 - x - half },
        tableWidth: half,
        head: [[{ content: singleLine(section.title), colSpan: 2 }]],
        body: section.rows.map(([label, value]) => [singleLine(label), singleLine(value)]),
        columnStyles: { 0: { cellWidth: 28, fontStyle: 'bold' } },
      });
      return doc.lastAutoTable.finalY;
    });
    y = Math.max(...ends) + gap;
  }

  const alignOf = (column) => ({ halign: column.align === 'right' ? 'right' : 'left' });
  autoTable(doc, {
    ...base,
    startY: y,
    head: [receipt.columns.map((column) => ({ content: singleLine(column.label), styles: alignOf(column) }))],
    body: receipt.items.map((item) => receipt.columns.map((column) => singleLine(item[column.key]))),
    foot: [receipt.columns.map((column) => ({
      content: String(receipt.totals[column.key] ?? '').trim(),
      styles: alignOf(column),
    }))],
    showFoot: 'lastPage',
    columnStyles: Object.fromEntries(receipt.columns.map((column, index) => [index, alignOf(column)])),
    footStyles: { fontStyle: 'bold', fillColor: [225, 236, 247], textColor: [5, 46, 94] },
  });
  y = doc.lastAutoTable.finalY + gap;

  if (receipt.payments?.length) {
    autoTable(doc, {
      ...base,
      startY: y,
      head: [['Data', 'Descrição', 'Método', 'Referência', { content: 'Valor', styles: { halign: 'right' } }]],
      body: receipt.payments.map((payment) => [
        singleLine(formatDate(payment.date)),
        singleLine(payment.description),
        singleLine(payment.method),
        singleLine(payment.reference),
        singleLine(payment.amount),
      ]),
      columnStyles: { 4: { halign: 'right' } },
    });
    y = doc.lastAutoTable.finalY + gap;
  }

  // Assinaturas com o QR code de validação ao centro, e o rodapé.
  if (y + 30 > doc.internal.pageSize.getHeight()) {
    doc.addPage();
    y = 8;
  }
  const side = 20;
  if (verifyUrl) {
    const matrix = qrMatrix(verifyUrl);
    const unit = side / matrix.length;
    doc.setFillColor(0, 0, 0);
    matrix.forEach((row, my) => row.forEach((dark, mx) => {
      if (dark) doc.rect(105 - side / 2 + mx * unit, y + 1 + my * unit, unit + 0.02, unit + 0.02, 'F');
    }));
  }
  doc.setTextColor(25, 35, 45);
  doc.setDrawColor(25, 35, 45);
  doc.setLineWidth(0.3);
  const lineY = y + 14;
  doc.line(left + 8, lineY, left + 70, lineY);
  doc.line(right - 70, lineY, right - 8, lineY);
  const centred = { align: 'center' };
  // «O Estudante» é o recibo por omissão; recibos de funcionários indicam o seu `signer`.
  text(receipt.signer ?? 'O Estudante', left + 39, lineY + 4, 8, 'normal', centred);
  text('A Secretaria', right - 39, lineY + 4, 8, 'normal', centred);
  y += side + 2;
  if (footer) {
    text(doc.splitTextToSize(footer, width).slice(0, 2), left, y + 3, 7, 'italic');
    y += 7;
  }
  return y;
}

/** Recibo em duas vias numa folha A4, com linha de corte ao meio. */
export function exportReceiptToPdf(receipt) {
  if (receipt.number === '…') throw new Error('O número do recibo ainda está a carregar.');
  const configuration = readReportConfiguration();
  const verifyUrl = receiptVerifyUrl(receipt.number);
  const scale = [1, 0.9, 0.8, 0.7].find((k) => {
    const draft = new jsPDF({ unit: 'mm', format: [210, 1500] });
    return drawReceiptCopy(draft, receipt, configuration, verifyUrl, 0, k) <= HALF_PAGE - 3;
  });
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title: receipt.title });
  drawReceiptCopy(doc, receipt, configuration, verifyUrl, 0, scale ?? 1);
  if (scale) {
    doc.setDrawColor(90, 90, 90);
    doc.setLineWidth(0.3);
    doc.setLineDashPattern([2, 1.5], 0);
    doc.line(4, HALF_PAGE, 206, HALF_PAGE);
    doc.setLineDashPattern([], 0);
    drawReceiptCopy(doc, receipt, configuration, verifyUrl, HALF_PAGE, scale);
  } else {
    // Recibo demasiado comprido para meia folha: cada via na sua página.
    doc.addPage();
    drawReceiptCopy(doc, receipt, configuration, verifyUrl, 0, 1);
  }
  downloadFile(doc.output('arraybuffer'), `${receipt.filename}.pdf`, 'application/pdf');
}

export function exportTableToCsv({ columns, rows, filename, title, details = [], secondary }) {
  const quote = (value) => {
    const text = String(value ?? '');
    const safeText = text !== '-' && /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${safeText.replaceAll('"', '""')}"`;
  };
  const content = [
    [quote(title), ...columns.slice(1).map(() => '')].join(','),
    ...details.map(({ label, value }) => (
      [quote(`${label}: ${value}`), ...columns.slice(1).map(() => '')].join(',')
    )),
    columns.map(({ label }) => quote(label)).join(','),
    ...rows.map((row) => columns.map(({ key }) => quote(row[key])).join(',')),
    ...(secondary ? [
      '',
      secondary.columns.map(({ label }) => quote(label)).join(','),
      ...secondary.rows.map((row) => secondary.columns.map(({ key }) => quote(row[key])).join(',')),
    ] : []),
  ].join('\r\n');
  downloadFile(`\uFEFF${content}`, `${filename}.csv`, 'text/csv;charset=utf-8');
}

export function exportTableToXml({ columns, rows, filename, title, details = [], secondary }) {
  const headers = columns.map(({ key, label }) => (
    `<Column name="${escapeXml(key)}" label="${escapeXml(label)}"/>`
  )).join('');
  const records = rows.map((row) => (
    `<Record>${columns.map(({ key }) => (
      `<Field name="${escapeXml(key)}">${escapeXml(row[key] ?? '')}</Field>`
    )).join('')}</Record>`
  )).join('');
  const secondaryXml = secondary ? `<Secondary><Columns>${secondary.columns.map(({ key, label }) => (
    `<Column name="${escapeXml(key)}" label="${escapeXml(label)}"/>`
  )).join('')}</Columns><Records>${secondary.rows.map((row) => (
    `<Record>${secondary.columns.map(({ key }) => (
      `<Field name="${escapeXml(key)}">${escapeXml(row[key] ?? '')}</Field>`
    )).join('')}</Record>`
  )).join('')}</Records></Secondary>` : '';
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<Export title="${escapeXml(title)}"><Title>${escapeXml(title)}</Title>${details.length ? `<Details>${details.map(({ label, value }) => `<Detail label="${escapeXml(label)}">${escapeXml(value)}</Detail>`).join('')}</Details>` : ''}<Columns>${headers}</Columns><Records>${records}</Records>${secondaryXml}</Export>`;
  downloadFile(`\uFEFF${xml}`, `${filename}.xml`, 'application/xml;charset=utf-8');
}

export function exportTableToExcel(options) {
  const { columns, filename, title, secondary } = options;
  const grouped = groupStudentRows(columns, options.rows, options.details);
  const rows = grouped?.rows ?? options.rows;
  const details = grouped?.details ?? options.details ?? [];
  const cell = (address, value, style) => (
    `<c r="${address}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`
  );
  const columnName = (index) => {
    let number = index + 1;
    let name = '';
    while (number > 0) {
      const remainder = (number - 1) % 26;
      name = String.fromCharCode(65 + remainder) + name;
      number = Math.floor((number - 1) / 26);
    }
    return name;
  };
  const lastColumn = columnName(columns.length - 1);
  const titleRow = `<row r="1">${cell(`A1`, title, 3)}</row>`;
  const offset = details.length;
  const detailRows = details.map(({ label, value }, index) => (
    `<row r="${index + 2}">${cell(`A${index + 2}`, `${label}: ${value}`, 3)}</row>`
  )).join('');
  const headerRowNumber = offset + 2;
  const headerRow = `<row r="${headerRowNumber}">${columns.map(({ label }, index) => (
    cell(`${columnName(index)}${headerRowNumber}`, label, 1)
  )).join('')}</row>`;
  const studentMerges = [];
  // Para cada linha, as colunas cujo valor já está numa célula unida acima.
  const covered = new Map();
  let firstRow = 3 + offset;
  grouped?.groups.forEach((group) => {
    columns.forEach(({ key }, columnIndex) => {
      if (!canMerge(grouped, group, key)) return;
      const column = columnName(columnIndex);
      studentMerges.push(`${column}${firstRow}:${column}${firstRow + group.length - 1}`);
      group.slice(1).forEach((row) => {
        if (!covered.has(row)) covered.set(row, new Set());
        covered.get(row).add(key);
      });
    });
    firstRow += group.length;
  });
  const dataRows = rows.map((row, rowIndex) => {
    const rowNumber = rowIndex + 3 + offset;
    return `<row r="${rowNumber}">${columns.map(({ key }, columnIndex) => (
      cell(
        `${columnName(columnIndex)}${rowNumber}`,
        covered.get(row)?.has(key) ? '' : row[key] ?? '',
        grouped?.mergeKeys.has(key) ? 4 : 2,
      )
    )).join('')}</row>`;
  }).join('');
  const mergeRefs = [
    ...Array.from({ length: offset + 1 }, (_, index) => `A${index + 1}:${lastColumn}${index + 1}`),
    ...studentMerges,
  ];
  // O filtro automático não funciona bem sobre células unidas.
  const autoFilter = grouped
    ? ''
    : `<autoFilter ref="A${headerRowNumber}:${lastColumn}${rows.length + headerRowNumber}"/>`;
  const secondaryStart = rows.length + 4 + offset;
  const secondaryRows = secondary ? `<row r="${secondaryStart}">${secondary.columns.map(({ label }, index) => (
    cell(`${columnName(index)}${secondaryStart}`, label, 1)
  )).join('')}</row>${secondary.rows.map((row, rowIndex) => {
    const rowNumber = secondaryStart + 1 + rowIndex;
    return `<row r="${rowNumber}">${secondary.columns.map(({ key }, columnIndex) => (
      cell(`${columnName(columnIndex)}${rowNumber}`, row[key] ?? '', 2)
    )).join('')}</row>`;
  }).join('')}` : '';
  const lastRow = secondary ? secondaryStart + secondary.rows.length : rows.length + 2 + offset;
  const dimensionColumn = columnName(Math.max(columns.length, secondary?.columns.length ?? 0) - 1);
  // Largura de cada coluna conforme o texto mais comprido, para não ficar cortado.
  const columnWidths = columns.map(({ key, label }, index) => {
    const longest = rows.reduce(
      (size, row) => Math.max(size, String(row[key] ?? '').length),
      String(label).length,
    );
    const width = Math.min(60, longest + 4);
    return `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`;
  }).join('');
  const worksheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${dimensionColumn}${lastRow}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="${headerRowNumber}" topLeftCell="A${headerRowNumber + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${columnWidths}</cols><sheetData>${titleRow}${detailRows}${headerRow}${dataRows}${secondaryRows}</sheetData>${autoFilter}<mergeCells count="${mergeRefs.length}">${mergeRefs.map((ref) => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells></worksheet>`;
  const files = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ['docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escapeXml(title)}</dc:title></cp:coreProperties>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Estudantes" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="12"/><name val="Times New Roman"/><family val="1"/></font><font><b/><sz val="12"/><name val="Times New Roman"/><family val="1"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9EAF7"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ['xl/worksheets/sheet1.xml', worksheet],
  ];
  downloadFile(
    zipFiles(files),
    `${filename}.xlsx`,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
}
import { schoolProfileKey } from './institution';
import { canMerge, groupStudentRows } from './studentGrouping';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate } from './date';
import { websiteLabel } from './website';
import { CERTIFICATE_DIRECTOR } from './certificateModels';
import { qrMatrix } from './qrcode';
import { receiptVerifyUrl } from './useReceiptNumber';
