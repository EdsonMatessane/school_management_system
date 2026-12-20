import { loadReportHeader } from '../../utils/reportHeader';

export const errorMessage = (error) => (
  error.response?.data?.message || error.message || 'Não foi possível concluir a operação.'
);

/** Logótipo da instituição, lido do sistema (o mesmo do report header). */
export const loadCertificateInstitution = async () => {
  const { logo, profile } = await loadReportHeader();
  return { logo, name: profile.institutionName };
};
