import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  GraduationCap,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  FileText,
  Award,
  ShieldCheck,
} from 'lucide-react';
import {
  MINEDU_PREP_BANK,
  type PrepTrack,
  type PrepFocus,
} from '@/lib/cnebCurriculum';

interface TeacherPrepModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTrack?: PrepTrack;
  onGeneratePrintableSimulacro: (track: PrepTrack, focus: 'all' | PrepFocus) => void;
}

const TRACK_LABELS: Record<PrepTrack, { title: string; subtitle: string }> = {
  ascenso: {
    title: 'Ascenso de Escala Magisterial',
    subtitle: 'Casuística pedagógica, evaluación RVM 094 y dominio disciplinar',
  },
  nombramiento: {
    title: 'Nombramiento Docente CPM',
    subtitle: 'Comprensión lectora, razonamiento lógico y conocimientos pedagógicos',
  },
  directivos: {
    title: 'Acceso a Cargos Directivos',
    subtitle: 'Gestión escolar (CGE 1-5), acompañamiento y convivencia SíseVe',
  },
};

const FOCUS_TABS: Array<{ id: 'all' | PrepFocus; label: string }> = [
  { id: 'all', label: 'Todo el Balotario' },
  { id: 'casuistica', label: 'Casuística CNEB' },
  { id: 'lectura', label: 'Comprensión Lectora' },
  { id: 'razonamiento', label: 'Razonamiento Lógico' },
];

export default function TeacherPrepModal({
  isOpen,
  onClose,
  initialTrack = 'ascenso',
  onGeneratePrintableSimulacro,
}: TeacherPrepModalProps) {
  const [selectedTrack, setSelectedTrack] = useState<PrepTrack>(initialTrack);
  const [selectedFocus, setSelectedFocus] = useState<'all' | PrepFocus>('all');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  useEffect(() => {
    if (isOpen) {
      setSelectedTrack(initialTrack);
      setQuestionIndex(0);
    }
  }, [isOpen, initialTrack]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const filteredQuestions = useMemo(() => {
    const byTrack = MINEDU_PREP_BANK.filter((q) => {
      const trackOk = q.track === selectedTrack || selectedFocus !== 'casuistica';
      const focusOk = selectedFocus === 'all' || q.focus === selectedFocus;
      return trackOk && focusOk;
    });
    if (byTrack.length > 0) return byTrack;
    return MINEDU_PREP_BANK.filter((q) => selectedFocus === 'all' || q.focus === selectedFocus);
  }, [selectedTrack, selectedFocus]);

  const currentQuestion = filteredQuestions[Math.min(questionIndex, Math.max(0, filteredQuestions.length - 1))];

  const stats = useMemo(() => {
    let answeredCount = 0;
    let correctCount = 0;
    for (const q of filteredQuestions) {
      if (answers[q.id] !== undefined) {
        answeredCount++;
        if (answers[q.id] === q.correctIndex) correctCount++;
      }
    }
    return { answeredCount, correctCount, total: filteredQuestions.length };
  }, [filteredQuestions, answers]);

  if (!isOpen || typeof document === 'undefined') return null;

  const selectedOption = currentQuestion ? answers[currentQuestion.id] : undefined;
  const hasAnsweredCurrent = selectedOption !== undefined;
  const isCurrentCorrect = hasAnsweredCurrent && currentQuestion && selectedOption === currentQuestion.correctIndex;

  const handleSelectOption = (optIdx: number) => {
    if (!currentQuestion || hasAnsweredCurrent) return;
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: optIdx }));
  };

  const handleResetQuiz = () => {
    setAnswers({});
    setQuestionIndex(0);
  };

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          transition={{ duration: 0.16 }}
          className="relative z-10 w-full max-w-4xl sm:max-w-5xl xl:max-w-6xl bg-white border border-slate-200/90 rounded-3xl shadow-[0_24px_80px_rgba(7,23,57,0.22)] text-[#0F172A] flex flex-col max-h-[92vh] overflow-hidden"
        >
          {/* Header */}
          <div className="px-7 py-5 sm:py-6 bg-[#F8FAFC] border-b border-slate-200/90 flex items-center justify-between gap-3 flex-shrink-0">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#EFF6FF] to-blue-50/80 border border-blue-200 text-[#1D4ED8] flex items-center justify-center flex-shrink-0 shadow-xs">
                <GraduationCap size={22} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg sm:text-xl font-black text-[#071739] tracking-tight leading-tight truncate">
                    Preparación Docente MINEDU · Simulacros CNEB
                  </h2>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200/80">
                    Oficial
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate mt-1 font-medium">
                  {TRACK_LABELS[selectedTrack].subtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-2xl flex items-center justify-center text-slate-400 hover:text-[#071739] hover:bg-slate-200/70 transition-all cursor-pointer flex-shrink-0"
              aria-label="Cerrar simulador docente"
              title="Cerrar (Esc)"
            >
              <X size={18} />
            </button>
          </div>

          {/* Controls Bar: Track + Focus Filter */}
          <div className="px-5 py-2.5 bg-[#F8FAFC] border-b border-slate-200 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(['ascenso', 'nombramiento', 'directivos'] as PrepTrack[]).map((trk) => {
                const active = selectedTrack === trk;
                return (
                  <button
                    key={trk}
                    type="button"
                    onClick={() => {
                      setSelectedTrack(trk);
                      setQuestionIndex(0);
                    }}
                    className={`px-3 py-1.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                      active
                        ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#071739] shadow-2xs ring-1 ring-blue-600/15'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-[#071739] hover:border-blue-300'
                    }`}
                  >
                    <Award size={14} className={active ? 'text-[#1D4ED8]' : 'text-slate-400'} />
                    <span className="text-xs font-bold truncate">{TRACK_LABELS[trk].title}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {FOCUS_TABS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setSelectedFocus(f.id);
                      setQuestionIndex(0);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                      selectedFocus === f.id
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-white text-slate-600 border-slate-200 hover:text-[#071739] hover:border-blue-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-[11px] font-bold">
                <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8]">
                  Aciertos: {stats.correctCount} / {stats.answeredCount} respondidas
                </span>
                <button
                  type="button"
                  onClick={handleResetQuiz}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-[#071739] hover:bg-slate-200/70 transition-colors cursor-pointer"
                  title="Reiniciar respuestas"
                >
                  <RotateCcw size={13} />
                </button>
              </div>
            </div>
          </div>

          {/* Question Canvas */}
          <div className="p-4 sm:p-5 overflow-y-auto space-y-3 flex-1 bg-white">
            {currentQuestion ? (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200">
                      Reactivo {Math.min(questionIndex + 1, filteredQuestions.length)} de {filteredQuestions.length}
                    </span>
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-[#071739] border border-slate-200">
                      {currentQuestion.area}
                    </span>
                    <span className="text-[11px] text-slate-600 font-medium">
                      {currentQuestion.competenceTag}
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                  <div
                    className="h-full bg-[#1D4ED8] transition-all duration-300"
                    style={{
                      width: `${Math.round(((Math.min(questionIndex + 1, filteredQuestions.length)) / Math.max(1, filteredQuestions.length)) * 100)}%`,
                    }}
                  />
                </div>

                {/* Statement */}
                <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs sm:text-[13px] text-[#071739] leading-relaxed font-medium">
                  {currentQuestion.question}
                </div>

                {/* Options */}
                <div className="space-y-1.5">
                  {currentQuestion.options.map((optText, idx) => {
                    const isSelected = selectedOption === idx;
                    const isCorrectOpt = idx === currentQuestion.correctIndex;
                    let cardStyle =
                      'bg-white border-slate-200 hover:border-[#2563EB] hover:bg-[#EFF6FF]/60 text-[#0F172A]';
                    if (hasAnsweredCurrent) {
                      if (isCorrectOpt) {
                        cardStyle = 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold';
                      } else if (isSelected && !isCorrectOpt) {
                        cardStyle = 'bg-rose-50 border-rose-400 text-rose-900';
                      } else {
                        cardStyle = 'bg-slate-50 border-slate-200 text-slate-400 opacity-75';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={hasAnsweredCurrent}
                        onClick={() => handleSelectOption(idx)}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-[13px] leading-snug transition-all flex items-start justify-between gap-3 ${cardStyle} ${
                          hasAnsweredCurrent ? 'cursor-default' : 'cursor-pointer'
                        }`}
                      >
                        <span>{optText}</span>
                        {hasAnsweredCurrent && isCorrectOpt && (
                          <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                        )}
                        {hasAnsweredCurrent && isSelected && !isCorrectOpt && (
                          <XCircle size={16} className="text-rose-600 flex-shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Rationale Feedback */}
                {hasAnsweredCurrent && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`p-3.5 rounded-xl border space-y-1 ${
                      isCurrentCorrect
                        ? 'bg-emerald-50 border-emerald-200'
                        : 'bg-amber-50 border-amber-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span
                        className={`text-xs font-bold flex items-center gap-1.5 ${
                          isCurrentCorrect ? 'text-emerald-800' : 'text-amber-800'
                        }`}
                      >
                        <ShieldCheck size={15} />
                        {isCurrentCorrect
                          ? 'Respuesta Correcta · Sustento Pedagógico MINEDU'
                          : 'Revisión Formativa · Sustento Pedagógico MINEDU'}
                      </span>
                      <span className="text-[10px] font-semibold text-[#071739] bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                        {currentQuestion.normRef}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {currentQuestion.pedagogicalRationale}
                    </p>
                  </motion.div>
                )}
              </>
            ) : (
              <div className="text-center py-8 text-xs text-slate-500">
                No se encontraron reactivos para este filtro. Cambia a &quot;Todo el Balotario&quot;.
              </div>
            )}
          </div>

          {/* Footer Navigation & Printable Simulacro */}
          <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={questionIndex <= 0}
                onClick={() => setQuestionIndex((i) => Math.max(0, i - 1))}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 disabled:opacity-40 border border-slate-200 text-[#071739] flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowLeft size={13} />
                <span>Anterior</span>
              </button>
              <button
                type="button"
                disabled={questionIndex >= filteredQuestions.length - 1}
                onClick={() => setQuestionIndex((i) => Math.min(filteredQuestions.length - 1, i + 1))}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 disabled:opacity-40 border border-slate-200 text-[#071739] flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
              >
                <span>Siguiente</span>
                <ArrowRight size={13} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onGeneratePrintableSimulacro(selectedTrack, selectedFocus);
                onClose();
              }}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <FileText size={14} />
              <span>Generar Simulacro Imprimible (.docx/.pdf)</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
