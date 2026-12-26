'use client';

import { useEffect, useRef, useState } from 'react';
import type { TourPlan } from '../src/chat';
import type { PublicContentSnapshot } from '../src/content';
import { localize, type Locale, type SceneId } from '../src/tour-data';
import { message } from '../src/i18n';
import TourChatMessage from './tour/chat/TourChatMessage';
import TourChatComposer from './tour/chat/TourChatComposer';
import useTourChatController from './tour/chat/useTourChatController';

interface TourChatProps {
  readonly open: boolean;
  readonly locale: Locale;
  readonly sceneId: SceneId;
  readonly content: PublicContentSnapshot;
  readonly onNavigate: (sceneId: SceneId) => void;
  readonly onOpenProgram: (programId: string) => void;
  readonly onOpenFaculty: (facultyId: string) => void;
  readonly onOpenActivity: (activityId: string) => void;
  readonly onOpenAcademics: () => void;
  readonly onStartTour: (plan: TourPlan) => void;
  readonly onStartTourTo: (sceneId: SceneId) => void;
  readonly onOpenChange: (open: boolean) => void;
  readonly getViewYaw?: () => number | undefined;
}

export default function TourChat({
  open,
  locale,
  sceneId,
  content,
  onNavigate,
  onOpenProgram,
  onOpenFaculty,
  onOpenActivity,
  onOpenAcademics,
  onStartTour,
  onStartTourTo,
  onOpenChange,
  getViewYaw
}: TourChatProps) {
  const {
    input,
    setInput,
    loading,
    messages,
    recommendationProfile,
    setRecommendationProfile,
    scene,
    suggestions,
    lastRequest,
    sendQuestion,
    handleSubmit,
    submitRecommendation,
    cancelRequest,
    sendSuggestedReply
  } = useTourChatController({ locale, sceneId, content, getViewYaw });
  const bodyRef = useRef<HTMLDivElement>(null);
  const [showAllSuggestions, setShowAllSuggestions] = useState(false);
  const latestAssistantId = messages.findLast((item) => item.role === 'assistant' && item.intent)?.id;
  useEffect(() => {
    if (!open) return;
    const body = bodyRef.current;
    const last = body?.querySelector<HTMLElement>('.tour-chat__message:last-of-type');
    if (body && last) body.scrollTop += last.getBoundingClientRect().top - body.getBoundingClientRect().top;
  }, [open, messages.length]);

  return (
    <div className={`tour-chat${open ? ' is-open' : ''}`}>
      <button
        className="tour-chat__toggle"
        type="button"
        aria-expanded={open}
        aria-controls="tour-chat-panel"
        aria-label={open ? message(locale, 'aiClose') : message(locale, 'aiOpen')}
        onClick={() => onOpenChange(!open)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 5h14v10H9l-4 4V5Z" /><path d="M8 9h8M8 12h5" />
        </svg>
        <span>AI</span>
      </button>

      <aside id="tour-chat-panel" className="tour-chat__panel" aria-label={message(locale, 'aiAssistant')} hidden={!open}>
        <header className="tour-chat__header">
          <div><strong>{message(locale, 'aiAssistant')}</strong><span>{localize(scene.title, locale)}</span></div>
          <button type="button" aria-label={message(locale, 'aiClose')} onClick={() => onOpenChange(false)}>×</button>
        </header>
        <div ref={bodyRef} className="tour-chat__body" aria-live="polite">
          {messages.length === 0 ? (
            <div className="tour-chat__welcome">
              <p>{message(locale, 'aiIntro')}</p>
            </div>
          ) : messages.map((item) => (
            <TourChatMessage
              key={item.id}
              item={item}
              locale={locale}
              currentSceneId={sceneId}
              content={content}
              recommendationProfile={recommendationProfile}
              loading={loading}
              onRecommendationProfileChange={setRecommendationProfile}
              onSubmitRecommendation={submitRecommendation}
              onNavigate={onNavigate}
              onOpenProgram={onOpenProgram}
              onOpenFaculty={onOpenFaculty}
              onOpenActivity={onOpenActivity}
              onOpenAcademics={onOpenAcademics}
              onStartTour={onStartTour}
              onStartTourTo={onStartTourTo}
              onClose={() => onOpenChange(false)}
              active={item.id === latestAssistantId}
              onSuggestedReply={sendSuggestedReply}
            />
          ))}
          {loading ? (
            <div className="tour-chat__thinking" role="status">
              <span>{message(locale, 'aiThinking')}</span>
              <button type="button" onClick={cancelRequest}>
                {locale === 'th' ? 'ยกเลิก' : 'Cancel'}
              </button>
            </div>
          ) : lastRequest && messages.at(-1)?.fallback ? (
            <button
              className="tour-chat__retry"
              type="button"
              onClick={() => void sendQuestion(lastRequest.message, lastRequest.recommendationProfile, true, lastRequest.selectedTourSceneId)}
            >
              {locale === 'th' ? 'ลองใหม่' : 'Try again'}
            </button>
          ) : null}
        </div>
        <section className="tour-chat__quick-questions" aria-labelledby="tour-chat-suggested-label">
          <div className="tour-chat__quick-questions-heading">
            <strong id="tour-chat-suggested-label">{message(locale, 'aiSuggested')}</strong>
            {suggestions.length > 2 && (
              <button type="button" aria-expanded={showAllSuggestions} aria-controls="tour-chat-extra-questions" onClick={() => setShowAllSuggestions((value) => !value)}>
                {message(locale, showAllSuggestions ? 'aiShowFewerQuestions' : 'aiShowMoreQuestions')}
              </button>
            )}
          </div>
          <div className="tour-chat__suggestions">
            {suggestions.slice(0, 2).map((question) => (
              <button type="button" key={question} disabled={loading} onClick={() => void sendQuestion(question, undefined, false, undefined, true)}>{question}</button>
            ))}
          </div>
          <div id="tour-chat-extra-questions" className="tour-chat__suggestions" hidden={!showAllSuggestions}>
            {showAllSuggestions && suggestions.slice(2).map((question) => (
              <button type="button" key={question} disabled={loading} onClick={() => void sendQuestion(question, undefined, false, undefined, true)}>{question}</button>
            ))}
          </div>
        </section>
        <TourChatComposer
          locale={locale}
          input={input}
          loading={loading}
          onInputChange={setInput}
          onSubmit={handleSubmit}
          onSend={() => void sendQuestion(input)}
        />
        <p className="tour-chat__privacy">{message(locale, 'aiPrivacy')}</p>
      </aside>
    </div>
  );
}
