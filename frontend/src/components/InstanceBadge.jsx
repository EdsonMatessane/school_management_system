import { useEffect, useState } from 'react';
import { getInstanceInfo, getSchoolProfile } from '../services/api';

export const MAIN_COLOR = '#04ad04';
export const PARTITION_COLOR = '#d32f2f';

/** Diz se se está no sistema principal ou numa repartição (é o servidor ligado que o indica). */
export function useInstanceInfo() {
  const [info, setInfo] = useState(null);
  useEffect(() => {
    let active = true;
    getInstanceInfo().then((result) => { if (active) setInfo(result); }).catch(() => {});
    return () => { active = false; };
  }, []);
  return info;
}

const ellipsis = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 };

/** Botão de opção marcado: verde «Main», ou vermelho com o endereço da repartição. */
export default function InstanceBadge({ info, withInstitution = false }) {
  if (!info) return null;
  const color = info.partition ? PARTITION_COLOR : MAIN_COLOR;
  const text = info.partition ? info.address || 'Partition' : 'Main';
  const institution = withInstitution
    ? getSchoolProfile().institutionName || info.institutionName
    : null;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
      {institution && (
        <>
          <strong style={{ ...ellipsis, maxWidth: '28vw' }} title={institution}>{institution}</strong>
          <span aria-hidden="true">|</span>
        </>
      )}
      <span
        aria-hidden="true"
        style={{
          width: 14, height: 14, flexShrink: 0, borderRadius: '50%', border: `2px solid ${color}`,
          background: `radial-gradient(circle, ${color} 0 3px, transparent 4px)`,
        }}
      />
      <strong style={{ ...ellipsis, maxWidth: '22vw', color }} title={text}>{text}</strong>
    </span>
  );
}
