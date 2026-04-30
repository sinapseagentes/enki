import React, { useState, useEffect, useCallback } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import confetti from 'canvas-confetti';

interface FocusTimerProps {
  cardId: string;
  onSessionComplete?: (duration: number) => void;
}

export const FocusTimer: React.FC<FocusTimerProps> = ({ cardId, onSessionComplete }) => {
  // Use cardId for session tracking if needed
  console.log(`Iniciando cronômetro para o cartão: ${cardId}`);
  const { scribeMode } = useTheme();
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  const [mode, setMode] = useState<'work' | 'break'>('work');

  const totalTime = mode === 'work' ? 25 * 60 : 5 * 60;
  const percentage = ((totalTime - timeLeft) / totalTime) * 100;

  const toggleTimer = () => setIsActive(!isActive);

  const resetTimer = useCallback(() => {
    setIsActive(false);
    setTimeLeft(mode === 'work' ? 25 * 60 : 5 * 60);
  }, [mode]);

  useEffect(() => {
    let interval: any = null;
    if (isActive && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0) {
      setIsActive(false);
      handleComplete();
    }
    return () => clearInterval(interval);
  }, [isActive, timeLeft]);

  const handleComplete = () => {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: scribeMode ? ['#9c6644', '#7f5539', '#ede0d4'] : ['#3b82f6', '#1e40af', '#93c5fd']
    });

    if (mode === 'work') {
      onSessionComplete?.(25);
      // Notificar usuário?
      if (confirm("Sessão de foco concluída! Deseja iniciar o descanso?")) {
        setMode('break');
        setTimeLeft(5 * 60);
        setIsActive(true);
      }
    } else {
      if (confirm("Descanso concluído! Voltar ao trabalho?")) {
        setMode('work');
        setTimeLeft(25 * 60);
        setIsActive(true);
      }
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className={`p-6 rounded-2xl flex flex-col items-center justify-center transition-all ${
      scribeMode 
        ? "bg-[#ede0d4] border-2 border-[#9c6644] shadow-[inset_0_2px_10px_rgba(156,102,68,0.2)]" 
        : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl"
    }`}>
      <div className="relative w-48 h-48 flex items-center justify-center">
        {/* Progress Circle Background */}
        <svg className="absolute w-full h-full -rotate-90">
          <circle
            cx="96"
            cy="96"
            r="88"
            fill="none"
            stroke={scribeMode ? "#e3d5ca" : "rgba(0,0,0,0.05)"}
            strokeWidth="8"
          />
          <circle
            cx="96"
            cy="96"
            r="88"
            fill="none"
            stroke={scribeMode ? "#9c6644" : "#3b82f6"}
            strokeWidth="8"
            strokeDasharray={2 * Math.PI * 88}
            strokeDashoffset={2 * Math.PI * 88 * (1 - percentage / 100)}
            strokeLinecap="round"
            className="transition-all duration-1000 ease-linear"
          />
        </svg>

        <div className="text-center z-10">
          <span className={`text-4xl font-mono font-bold block ${
            scribeMode ? "text-[#4a2c2a]" : "text-slate-800 dark:text-white"
          }`}>
            {formatTime(timeLeft)}
          </span>
          <span className={`text-[10px] uppercase font-bold tracking-widest ${
            scribeMode ? "text-[#7f5539]" : "text-slate-400"
          }`}>
            {mode === 'work' ? (scribeMode ? "Tempo de Escrita" : "Foco") : (scribeMode ? "Meditação" : "Descanso")}
          </span>
        </div>
      </div>

      <div className="flex gap-4 mt-8">
        <button
          onClick={toggleTimer}
          className={`px-6 py-2 rounded-full font-bold transition-all active-shrink flex items-center gap-2 ${
            isActive 
              ? "bg-amber-100 text-amber-700 hover:bg-amber-200 border border-amber-200" 
              : (scribeMode ? "bg-[#9c6644] text-white hover:bg-[#7f5539]" : "bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-500/30")
          }`}
        >
          {isActive ? (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
          ) : (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" /></svg>
          )}
          {isActive ? "Pausar" : "Iniciar"}
        </button>

        <button
          onClick={resetTimer}
          className={`p-2 rounded-full transition-all hover:bg-slate-100 dark:hover:bg-slate-700 ${
            scribeMode ? "text-[#9c6644]" : "text-slate-400"
          }`}
          title="Resetar"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
        </button>
      </div>

      {mode === 'work' && !isActive && timeLeft === 25 * 60 && (
        <div className="flex gap-2 mt-4">
          {[10, 25, 45, 60].map(m => (
            <button 
              key={m}
              onClick={() => setTimeLeft(m * 60)}
              className={`text-[10px] font-bold px-2 py-1 rounded transition-all ${
                timeLeft === m * 60 
                  ? (scribeMode ? "bg-[#9c6644] text-white" : "bg-blue-600 text-white")
                  : "bg-slate-100 dark:bg-slate-700 text-slate-500"
              }`}
            >
              {m}m
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
