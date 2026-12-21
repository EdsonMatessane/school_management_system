import { useMemo } from 'react';
import { MenuItem, TextField } from '@mui/material';
import { changeCourseFilters, relatedCourseOptions } from '../utils/courseFilters';
import { displayText } from '../utils/displayText';

export const emptyCourseFilters = { courseId: '', categoryId: '', levelId: '', modalityId: '' };

/** Filtra linhas que trazem o `courseId`; sem filtro escolhido, mostra tudo. */
export const filterByCourseFilters = (rows, courses, filters) => rows.filter((row) => {
  const course = courses.find((item) => item.id === row.courseId);
  if (filters.courseId && String(row.courseId) !== filters.courseId) return false;
  if (filters.categoryId && String(course?.categoryId) !== filters.categoryId) return false;
  if (filters.levelId && String(course?.levelId) !== filters.levelId) return false;
  if (filters.modalityId && String(course?.modalityId) !== filters.modalityId) return false;
  return true;
});

const fieldProps = {
  select: true,
  size: 'small',
  slotProps: { select: { displayEmpty: true }, inputLabel: { shrink: true } },
};

/** Filtros de curso, categoria, nível e modalidade (padrão do projecto), com a opção «Todos». */
export default function CourseFilterFields({ courses, filters, onChange }) {
  const selectedCourse = courses.find((course) => String(course.id) === filters.courseId);
  const related = useMemo(
    () => relatedCourseOptions(courses, selectedCourse),
    [courses, selectedCourse],
  );
  const change = (key) => (event) => onChange(
    changeCourseFilters(courses, filters, key, event.target.value),
  );
  const field = (key, label, options, disabled = false) => (
    <TextField
      {...fieldProps}
      label={label}
      value={filters[key]}
      disabled={disabled}
      onChange={change(key)}
    >
      <MenuItem value="">Todos</MenuItem>
      {options.map((option) => (
        <MenuItem key={option.id} value={String(option.id)}>{displayText(option.name)}</MenuItem>
      ))}
    </TextField>
  );

  return (
    <div className="cacoin-tests-dashboard-filter-grid" style={{ marginBottom: 16 }}>
      {field('courseId', 'Curso', courses)}
      {field('categoryId', 'Categoria', related.categories, !selectedCourse)}
      {field('levelId', 'Nível', related.levels, !selectedCourse)}
      {field('modalityId', 'Modalidade', related.modalities, !selectedCourse)}
    </div>
  );
}
