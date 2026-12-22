import { downloadFile } from './dataExport';
import { createWelcomeLetter, welcomeLetterFileName } from './welcomeLetter';

export const staffLetterAudience = (staffType) => (staffType === 'teachers' ? 'TEACHER' : 'STAFF');

/** Welcome Letter pedida depois do registo: sem a palavra-passe em claro. */
export async function exportStaffLetter(staff) {
  const person = {
    code: String(staff.staffCode ?? '').toUpperCase(),
    name: [staff.firstName, staff.surname].filter(Boolean).join(' '),
  };
  const doc = await createWelcomeLetter(person, undefined, staffLetterAudience(staff.staffType));
  downloadFile(doc.output('arraybuffer'), welcomeLetterFileName(person), 'application/pdf');
}
