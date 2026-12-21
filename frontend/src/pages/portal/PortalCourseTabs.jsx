/** Separadores por curso (só aparecem quando o estudante tem mais de um curso). */
export default function PortalCourseTabs({ options, value, onChange, allLabel }) {
  if (options.length < 2) return null;
  return (
    <div className="portal-tabs portal-course-tabs">
      {allLabel && (
        <button
          type="button"
          className={`portal-tab${value === '' ? ' active' : ''}`}
          onClick={() => onChange('')}
        >
          {allLabel}
        </button>
      )}
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          className={`portal-tab${value === option.key ? ' active' : ''}`}
          onClick={() => onChange(option.key)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
