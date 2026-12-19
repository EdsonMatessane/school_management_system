import { useEffect, useState } from 'react';
import { getGradeModels } from '../services/api';

let cache = null;

/** Modelos de registo de notas e de pauta (colunas incluídas), carregados uma só vez. */
export function useGradeModels() {
  const [models, setModels] = useState(cache ?? []);
  const [loading, setLoading] = useState(!cache);
  const [error, setError] = useState('');

  useEffect(() => {
    if (cache) return undefined;
    let mounted = true;
    getGradeModels()
      .then((loaded) => {
        cache = loaded;
        if (mounted) setModels(loaded);
      })
      .catch((loadError) => {
        if (mounted) {
          setError(loadError.response?.data?.message || loadError.message || 'Não foi possível carregar os modelos.');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return { models, loading, error };
}

export const resultLabels = { APPROVED: 'Aprovado', REJECTED: 'Reprovado' };
export const observationLabels = { ADMITTED: 'Admitido', EXCLUDED: 'Excluído' };

export const statusLabel = (value) => resultLabels[value] ?? observationLabels[value] ?? '';

export const statusClass = (value) => (
  value === 'APPROVED' || value === 'ADMITTED' ? 'paid' : 'pending'
);
