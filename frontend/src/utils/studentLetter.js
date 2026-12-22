import { downloadFile } from './dataExport';
import { createWelcomeLetter, welcomeLetterFileName } from './welcomeLetter';

/** Welcome Letter pedida depois da inscrição (portal e pesquisa): sem a palavra-passe em claro. */
export async function exportStudentLetter(documents) {
  const student = { code: documents.code, name: documents.name };
  const doc = await createWelcomeLetter(student);
  downloadFile(doc.output('arraybuffer'), welcomeLetterFileName(student), 'application/pdf');
}
