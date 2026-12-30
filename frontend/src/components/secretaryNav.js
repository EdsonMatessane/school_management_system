import { Ban, Clock3, LayoutDashboard, UserPlus, UsersRound } from 'lucide-react';
import { hrProfileSection } from './teacherNav';

// Portal da Secretaria: Meu Perfil (igual ao do RH), Dashboard e Estudantes.
export const secretarySections = [
  hrProfileSection,
  { id: 'secretary-dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'students', label: 'Estudantes', icon: UsersRound },
];

const groups = {
  'secretary-dashboard': [
    { id: 'secretary-dashboard-group', label: 'Dashboard', icon: LayoutDashboard,
      links: [{ id: 'secretary-dashboard', label: 'Dashboard', icon: LayoutDashboard }] },
  ],
  students: [
    { id: 'secretary-students-group', label: 'Estudantes', icon: UsersRound,
      links: [
        { id: 'student-enroll', label: 'Inscrever', icon: UserPlus },
        { id: 'student-pending', label: 'Pendentes', icon: Clock3 },
        { id: 'student-rejected', label: 'Rejeitados', icon: Ban },
      ] },
  ],
};

const areaIdOf = (sectionId) =>
  Object.keys(groups).find((areaId) =>
    groups[areaId].some((group) => group.links.some((link) => link.id === sectionId)))
  ?? 'secretary-dashboard';

export const secretaryAreaOf = (sectionId) =>
  secretarySections.find(({ id }) => id === areaIdOf(sectionId));

export const secretaryGroupsOf = (sectionId) => groups[areaIdOf(sectionId)];

export const secretaryLinkOf = (sectionId) =>
  secretaryGroupsOf(sectionId).flatMap((group) => group.links)
    .find((link) => link.id === sectionId)
  ?? secretaryGroupsOf(sectionId)[0].links[0];

export const secretaryFirstSection = (areaId) => {
  if (areaId === 'profile') return 'teacher-info';
  return groups[areaId]?.[0].links[0].id ?? 'secretary-dashboard';
};
