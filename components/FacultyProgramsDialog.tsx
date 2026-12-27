'use client';

import { useEffect, useRef, useState } from 'react';
import { isSceneId, localizeContent, type ContentSource, type PublicContentSnapshot } from '../src/content';
import type { Locale, SceneId } from '../src/tour-data';
import { FITM_FACULTY_SLUG } from '../src/tour-destinations';
import { facultyIntroduction } from '../src/faculty-introductions';
import { message } from '../src/i18n';
import { ModalDialog } from './ModalDialog';
import DescriptionBlocks from './DescriptionBlocks';

interface FacultyProgramsDialogProps {
  readonly open: boolean;
  readonly locale: Locale;
  readonly content: PublicContentSnapshot;
  readonly initialFacultyId?: string;
  readonly initialProgramId?: string;
  readonly onClose: () => void;
  readonly onNavigate: (sceneId: SceneId) => void;
  readonly onExploreFitm: () => void;
}

type AcademicSelection = { facultyId?: string; programId?: string };

function SourceLine({ source, locale }: { readonly source: ContentSource; readonly locale: Locale }) {
  return (
    <p className="academics-source">
      <strong>{message(locale, 'sourceLabel')}:</strong>
      {source.url ? (
        <a href={source.url} target="_blank" rel="noopener noreferrer">
          {localizeContent(source.label, locale)}
        </a>
      ) : <span>{localizeContent(source.label, locale)}</span>}
    </p>
  );
}

export default function FacultyProgramsDialog({
  open, locale, content, initialFacultyId, initialProgramId, onClose, onNavigate, onExploreFitm
}: FacultyProgramsDialogProps) {
  const [selection, setSelection] = useState<AcademicSelection>();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const initialProgram = content.programs.find((program) => program.id === initialProgramId);
  const activeSelection = selection ?? { facultyId: initialProgram?.facultyId ?? initialFacultyId, programId: initialProgram?.id };
  const selectedFaculty = content.faculties.find((item) => item.id === activeSelection.facultyId);
  const faculty = selectedFaculty && facultyIntroduction(selectedFaculty);
  const facultyPrograms = faculty ? content.programs.filter((program) => program.facultyId === faculty.id) : [];
  const program = facultyPrograms.find((item) => item.id === activeSelection.programId);
  const programGroups = Array.from(facultyPrograms.reduce((groups, item) => {
    const key = item.department ? localizeContent(item.department, locale) : message(locale, 'otherProgramsDepartment');
    const entries = groups.get(key) ?? [];
    entries.push(item);
    groups.set(key, entries);
    return groups;
  }, new Map<string, typeof facultyPrograms>()));
  const linkedSceneId = faculty?.sceneId;
  const facultySceneId = linkedSceneId && isSceneId(linkedSceneId) ? linkedSceneId : undefined;
  const alternativeLocale = locale === 'th' ? 'en' : 'th';

  useEffect(() => {
    if (!open || !selection) return;
    const heading = headingRef.current;
    heading?.closest('.dialog-card')?.scrollTo({ top: 0 });
    heading?.focus({ preventScroll: true });
  }, [open, selection]);

  const chooseFaculty = (facultyId: string) => setSelection({ facultyId: facultyId || undefined });
  const chooseProgram = (programId: string) => setSelection({ facultyId: faculty?.id, programId: programId || undefined });

  return (
    <ModalDialog open={open} titleId="academics-dialog-title" wide className="app-dialog--academics" closeLabel={message(locale, 'close')} onClose={onClose}>
      <p className="eyebrow">{message(locale, 'academicsEyebrow')}</p>
      <h2 id="academics-dialog-title">{message(locale, 'academicsTitle')}</h2>
      {!faculty && <p className="dialog-description">{message(locale, 'academicsDescription')}</p>}

      <div className="academics-layout">
        {faculty && (
          <nav className="academics-navigation" aria-label={message(locale, 'academicsNavigation')}>
            <button className="academics-back" type="button" onClick={() => program ? chooseProgram('') : chooseFaculty('')}>
              <span aria-hidden="true">←</span> {message(locale, program ? 'backToPrograms' : 'backToFaculties')}
            </button>
            <label><span>{message(locale, 'facultiesLabel')}</span>
              <select value={faculty.id} onChange={(event) => chooseFaculty(event.target.value)}>
                <option value="">{message(locale, 'selectFaculty')}</option>
                {content.faculties.map((item) => <option key={item.id} value={item.id}>{localizeContent(item.name, locale)}</option>)}
              </select>
            </label>
            {facultyPrograms.length > 0 && <label><span>{message(locale, 'programsLabel')}</span>
              <select value={program?.id ?? ''} onChange={(event) => chooseProgram(event.target.value)}>
                <option value="">{message(locale, 'viewFacultyDetails')}</option>
                {programGroups.map(([department, programs]) => <optgroup key={department} label={department}>
                  {programs.map((item) => <option key={item.id} value={item.id}>{localizeContent(item.name, locale)}</option>)}
                </optgroup>)}
              </select>
            </label>}
          </nav>
        )}
        {!faculty ? (
          <section className="academics-faculties" aria-labelledby="academics-faculties-heading">
            <h3 id="academics-faculties-heading" ref={headingRef} tabIndex={-1}>{message(locale, 'facultiesLabel')}</h3>
            {content.faculties.length ? content.faculties.map((item) => (
              <button type="button" key={item.id} onClick={() => chooseFaculty(item.id)}>
                <strong>{localizeContent(item.name, locale)}</strong>
                <span>{localizeContent(item.summary, locale)}</span>
              </button>
            )) : <p className="academics-empty">{message(locale, 'noFaculties')}</p>}
          </section>
        ) : !program ? (
          <section className="academics-programs" aria-labelledby="academics-faculty-heading">
            <div className="academics-faculty-summary">
              <h3 id="academics-faculty-heading" ref={headingRef} tabIndex={-1}>{localizeContent(faculty.name, locale)}</h3>
              <p className="scene-alt-title" lang={alternativeLocale}>{localizeContent(faculty.name, alternativeLocale)}</p>
              {faculty.images?.[0] && (
                <img className="academics-program-image" src={faculty.images[0].src} alt={localizeContent(faculty.images[0].alt, locale)} loading="lazy" decoding="async" />
              )}
              <DescriptionBlocks className="academics-program-description" text={localizeContent(faculty.description, locale)} />
              <SourceLine source={faculty.source} locale={locale} />
              {(facultySceneId || faculty.slug === FITM_FACULTY_SLUG) && <div className="academics-program-faculty__actions">
                {faculty.slug === FITM_FACULTY_SLUG && <button type="button" className="is-primary" onClick={onExploreFitm}>{message(locale, 'viewFitmDestinations')}</button>}
                {facultySceneId && <button type="button" onClick={() => onNavigate(facultySceneId)}>{message(locale, 'goToFacultyScene')}</button>}
              </div>}
            </div>
            <h4 className="academics-programs-heading">{message(locale, 'programsLabel')}</h4>
            {facultyPrograms.length ? (
              <div className="academics-program-list">
                {programGroups.map(([department, programs]) => (
                  <section className="academics-program-group" key={department}>
                    <h5>{department}</h5>
                    {programs.map((item) => (
                      <button type="button" key={item.id} onClick={() => chooseProgram(item.id)}>
                        <strong>{localizeContent(item.name, locale)}</strong>
                        <span>{localizeContent(item.level, locale)}</span>
                      </button>
                    ))}
                  </section>
                ))}
              </div>
            ) : <p className="academics-empty">{message(locale, 'noPrograms')}</p>}
          </section>
        ) : (
          <article className="academics-detail" aria-labelledby="academics-program-heading">
            <p className="eyebrow">{localizeContent(program.level, locale)}</p>
            <h3 id="academics-program-heading" ref={headingRef} tabIndex={-1}>{localizeContent(program.name, locale)}</h3>
            <p className="scene-alt-title" lang={alternativeLocale}>{localizeContent(program.name, alternativeLocale)}</p>
            <section className="academics-program-faculty" aria-label={message(locale, 'programFacultyLabel')}>
              <span>{message(locale, 'programFacultyLabel')}</span>
              <strong>{localizeContent(faculty.name, locale)}</strong>
              <div className="academics-program-faculty__actions">
                <button type="button" onClick={() => chooseProgram('')}>{message(locale, 'viewFacultyDetails')}</button>
                {facultySceneId && (
                  <button className="is-primary" type="button" onClick={() => onNavigate(facultySceneId)}>{message(locale, 'goToFacultyScene')}</button>
                )}
              </div>
            </section>
            {(program.images?.[0]?.src || program.imageUrl) && (
              <img className="academics-program-image" src={program.images?.[0]?.src ?? program.imageUrl}
                alt={localizeContent(program.images?.[0]?.alt ?? program.name, locale)} loading="lazy" decoding="async" />
            )}
            <p className="academics-program-summary">{localizeContent(program.summary, locale)}</p>
            <dl className="academics-program-facts">
              {program.department && <><dt>{message(locale, 'departmentLabel')}</dt><dd>{localizeContent(program.department, locale)}</dd></>}
              <dt>{message(locale, 'programLevel')}</dt><dd>{localizeContent(program.level, locale)}</dd>
              <dt>{message(locale, 'admissionLabel')}</dt><dd>{localizeContent(program.admission, locale)}</dd>
            </dl>
            <h4>{message(locale, 'programDetails')}</h4>
            <p className="academics-program-description">{localizeContent(program.description, locale)}</p>
            <SourceLine source={program.source} locale={locale} />
          </article>
        )}
      </div>
    </ModalDialog>
  );
}
