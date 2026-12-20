import { loadReportHeader } from '../../utils/reportHeader';

export const errorMessage = (error) => (
  error.response?.data?.message || error.message || 'Não foi possível concluir a operação.'
);

/** Logótipo e lema da instituição, lidos do sistema (os mesmos do report header). */
export const loadCertificateInstitution = async () => {
  const { logo, profile } = await loadReportHeader();
  return { logo, name: profile.institutionName, slogan: profile.institutionSlogan };
};
