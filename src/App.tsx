import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import * as pdfjs from 'pdfjs-dist';
import { jsPDF } from 'jspdf';
import { 
  BookOpen, 
  BrainCircuit, 
  ChevronRight, 
  ClipboardCheck, 
  FileText, 
  Loader2, 
  Plus, 
  RotateCcw, 
  Sparkles,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Trophy,
  Upload,
  FileUp,
  File,
  Download,
  Star,
  Send,
  Clock,
  BookMarked,
  Lightbulb,
  AlertTriangle,
  Zap,
  Sigma
} from 'lucide-react';
import { generateQuiz, generateRevisionSheet, generateWeaknessPrediction } from './services/geminiService';
import { Difficulty, QuizResponse, Question, QuestionType, RevisionSheet, WeaknessPrediction } from './types';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export default function App() {
  const [notes, setNotes] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>(Difficulty.MEDIUM);
  const [numQuestions, setNumQuestions] = useState(5);
  const [loading, setLoading] = useState(false);
  const [quiz, setQuiz] = useState<QuizResponse | null>(null);
  const [revisionSheet, setRevisionSheet] = useState<RevisionSheet | null>(null);
  const [weaknessPrediction, setWeaknessPrediction] = useState<WeaknessPrediction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Quiz taking state
  const [isTakingQuiz, setIsTakingQuiz] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [showResults, setShowResults] = useState(false);
  const [revealedAnswers, setRevealedAnswers] = useState<Record<number, boolean>>({});
  const [loadingRevision, setLoadingRevision] = useState(false);
  const [loadingWeakness, setLoadingWeakness] = useState(false);
  const [activeView, setActiveView] = useState<'quiz' | 'revision' | 'weakness'>('quiz');
  
  // Timer state
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  
  // Feedback state
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  const handleFileUpload = async (file: File) => {
    setError(null);
    setLoading(true);
    
    try {
      if (file.type === 'application/pdf') {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
        let fullText = '';
        
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map((item: any) => item.str).join(' ');
          fullText += pageText + '\n';
        }
        
        setNotes(fullText.trim());
      } else if (file.type === 'text/plain' || file.name.endsWith('.txt') || file.name.endsWith('.md')) {
        const text = await file.text();
        setNotes(text.trim());
      } else {
        setError('Unsupported file type. Please upload a PDF or text file.');
      }
    } catch (err) {
      console.error(err);
      setError('Failed to read file. Please try again or paste text manually.');
    } finally {
      setLoading(false);
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileUpload(file);
  };

  const handleGenerate = async () => {
    if (!notes.trim()) {
      setError('Please paste some study notes first.');
      return;
    }
    
    setLoading(true);
    setError(null);
    setQuiz(null);
    setIsTakingQuiz(false);
    setShowResults(false);
    setCurrentQuestionIndex(0);
    setUserAnswers({});
    setRevealedAnswers({});

    try {
      const result = await generateQuiz(notes, difficulty, numQuestions);
      setQuiz(result);
    } catch (err) {
      console.error(err);
      setError('Failed to generate quiz. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateRevision = async () => {
    if (!notes.trim()) {
      setError('Please paste some study notes first.');
      return;
    }
    
    setLoadingRevision(true);
    setError(null);
    setRevisionSheet(null);

    try {
      const result = await generateRevisionSheet(notes);
      setRevisionSheet(result);
    } catch (err) {
      console.error(err);
      setError('Failed to generate revision sheet. Please try again.');
    } finally {
      setLoadingRevision(false);
    }
  };

  const downloadRevisionSheet = () => {
    if (!revisionSheet) return;
    
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 20;

    // Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text(revisionSheet.title, pageWidth / 2, y, { align: 'center' });
    y += 15;

    // Summary
    doc.setFontSize(14);
    doc.text('Summary', 20, y);
    y += 7;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    const summaryLines = doc.splitTextToSize(revisionSheet.summary, pageWidth - 40);
    doc.text(summaryLines, 20, y);
    y += (summaryLines.length * 5) + 10;

    // Key Concepts
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('Key Concepts', 20, y);
    y += 10;
    revisionSheet.key_concepts.forEach(concept => {
      if (y > 270) { doc.addPage(); y = 20; }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(`${concept.term}:`, 20, y);
      doc.setFont('helvetica', 'normal');
      const defLines = doc.splitTextToSize(concept.definition, pageWidth - 60);
      doc.text(defLines, 50, y);
      y += (defLines.length * 5) + 5;
    });
    y += 5;

    // Study Tips
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('Study Tips', 20, y);
    y += 10;
    revisionSheet.study_tips.forEach(tip => {
      if (y > 270) { doc.addPage(); y = 20; }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      const tipLines = doc.splitTextToSize(`• ${tip}`, pageWidth - 40);
      doc.text(tipLines, 20, y);
      y += (tipLines.length * 5) + 3;
    });
    y += 10;

    // Mnemonics
    if (revisionSheet.mnemonics.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('Mnemonics', 20, y);
      y += 10;
      revisionSheet.mnemonics.forEach(m => {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.text(`${m.concept}:`, 20, y);
        doc.setFont('helvetica', 'italic');
        doc.text(m.mnemonic, 50, y);
        y += 10;
      });
    }

    doc.save(`${revisionSheet.title.replace(/\s+/g, '_')}_Revision_Sheet.pdf`);
  };

  const handleGenerateWeakness = async () => {
    if (!notes.trim()) {
      setError('Please paste some study notes first.');
      return;
    }
    
    setLoadingWeakness(true);
    setError(null);
    setWeaknessPrediction(null);

    try {
      const result = await generateWeaknessPrediction(notes);
      setWeaknessPrediction(result);
    } catch (err) {
      console.error(err);
      setError('Failed to generate weakness prediction. Please try again.');
    } finally {
      setLoadingWeakness(false);
    }
  };

  const downloadWeaknessReport = () => {
    if (!weaknessPrediction) return;
    
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 20;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text('Weakness Prediction Report', pageWidth / 2, y, { align: 'center' });
    y += 15;

    // Common Mistakes
    doc.setFontSize(14);
    doc.text('Common Mistakes', 20, y);
    y += 10;
    weaknessPrediction.common_mistakes.forEach(m => {
      if (y > 260) { doc.addPage(); y = 20; }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(`Topic: ${m.topic}`, 20, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      const mistakeLines = doc.splitTextToSize(`Mistake: ${m.mistake}`, pageWidth - 40);
      doc.text(mistakeLines, 20, y);
      y += (mistakeLines.length * 5);
      const correctionLines = doc.splitTextToSize(`Correction: ${m.correction}`, pageWidth - 40);
      doc.text(correctionLines, 20, y);
      y += (correctionLines.length * 5) + 5;
    });
    y += 5;

    // Memory Tips
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('Memory Tips', 20, y);
    y += 10;
    weaknessPrediction.memory_tips.forEach(tip => {
      if (y > 260) { doc.addPage(); y = 20; }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      const tipLines = doc.splitTextToSize(`• ${tip}`, pageWidth - 40);
      doc.text(tipLines, 20, y);
      y += (tipLines.length * 5) + 2;
    });
    y += 10;

    // Formulas
    if (weaknessPrediction.important_formulas.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('Important Formulas', 20, y);
      y += 10;
      weaknessPrediction.important_formulas.forEach(f => {
        if (y > 260) { doc.addPage(); y = 20; }
        doc.setFont('helvetica', 'bold');
        doc.text(`${f.name}: ${f.formula}`, 20, y);
        y += 5;
        doc.setFont('helvetica', 'normal');
        doc.text(`Context: ${f.context}`, 20, y);
        y += 10;
      });
    }

    doc.save('Weakness_Prediction_Report.pdf');
  };

  const handleAnswerSelect = (questionId: number, answer: string) => {
    setUserAnswers(prev => ({ ...prev, [questionId]: answer }));
  };

  const isChoiceType = (type: string) => {
    const t = type.toLowerCase();
    return t.includes('mcq') || t.includes('true') || t.includes('false') || t.includes('choice');
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  React.useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isTakingQuiz && timeLeft !== null && timeLeft > 0 && !showResults) {
      interval = setInterval(() => {
        setTimeLeft(prev => {
          if (prev !== null && prev > 0) return prev - 1;
          return 0;
        });
      }, 1000);
    } else if (timeLeft === 0 && !showResults && isTakingQuiz) {
      setShowResults(true);
    }
    return () => clearInterval(interval);
  }, [isTakingQuiz, timeLeft, showResults]);

  const calculateScore = () => {
    if (!quiz) return 0;
    let correct = 0;
    quiz.questions.forEach(q => {
      if (userAnswers[q.question_id]?.toLowerCase().trim() === q.correct_answer.toLowerCase().trim()) {
        correct++;
      }
    });
    return correct;
  };

  const downloadReport = () => {
    if (!quiz) return;
    const doc = new jsPDF();
    const score = calculateScore();
    const percentage = ((score / quiz.questions.length) * 100).toFixed(1);

    doc.setFontSize(20);
    doc.text('EduAssess AI - Quiz Report', 20, 20);
    
    doc.setFontSize(12);
    doc.text(`Difficulty: ${quiz.quiz_metadata.difficulty}`, 20, 35);
    doc.text(`Score: ${score} / ${quiz.questions.length} (${percentage}%)`, 20, 42);
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 20, 49);

    let y = 65;
    quiz.questions.forEach((q, idx) => {
      if (y > 250) {
        doc.addPage();
        y = 20;
      }
      const isCorrect = userAnswers[q.question_id]?.toLowerCase().trim() === q.correct_answer.toLowerCase().trim();
      
      doc.setFont('helvetica', 'bold');
      doc.text(`${idx + 1}. ${q.question}`, 20, y);
      y += 7;
      
      doc.setFont('helvetica', 'normal');
      doc.text(`Your Answer: ${userAnswers[q.question_id] || '(No answer)'}`, 25, y);
      y += 7;
      
      if (!isCorrect) {
        doc.setTextColor(200, 0, 0);
        doc.text(`Correct Answer: ${q.correct_answer}`, 25, y);
        doc.setTextColor(0, 0, 0);
        y += 7;
      } else {
        doc.setTextColor(0, 150, 0);
        doc.text('Correct!', 25, y);
        doc.setTextColor(0, 0, 0);
        y += 7;
      }
      
      const splitExplanation = doc.splitTextToSize(`Explanation: ${q.explanation}`, 160);
      doc.setFontSize(10);
      doc.text(splitExplanation, 25, y);
      y += (splitExplanation.length * 5) + 10;
    });

    doc.save('quiz-report.pdf');
  };

  const resetQuiz = () => {
    setQuiz(null);
    setRevisionSheet(null);
    setWeaknessPrediction(null);
    setNotes('');
    setIsTakingQuiz(false);
    setShowResults(false);
    setRevealedAnswers({});
    setActiveView('quiz');
  };

  return (
    <div className="h-screen bg-[#F5F5F0] text-[#2C2C2C] font-sans selection:bg-[#E5E5DB] flex overflow-hidden">
      {/* Sidebar - Controls & Input */}
      <aside className="w-[420px] border-r border-[#E5E5DB] bg-white flex flex-col shrink-0 z-20">
        <div className="p-8 border-b border-[#E5E5DB] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#5A5A40] rounded-2xl flex items-center justify-center text-white shadow-sm">
              <BrainCircuit size={24} />
            </div>
            <h1 className="text-2xl font-serif font-bold tracking-tight">EduAssess</h1>
          </div>
          {quiz && (
            <button 
              onClick={resetQuiz}
              className="p-2 text-[#5A5A40] hover:bg-[#F5F5F0] rounded-xl transition-colors"
              title="Reset Assessment"
            >
              <RotateCcw size={18} />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
          <div className="space-y-4">
            <label className="block text-[10px] font-bold text-[#707060] uppercase tracking-[0.2em]">Study Material</label>
            <div 
              className={`relative group transition-all ${isDragging ? 'scale-[1.01]' : ''}`}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
            >
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Paste your notes or drop a file here..."
                className="w-full h-80 p-6 bg-[#F5F5F0]/50 border border-[#E5E5DB] rounded-[24px] focus:ring-4 focus:ring-[#5A5A40]/5 focus:border-[#5A5A40] outline-none transition-all resize-none text-[#2C2C2C] leading-relaxed text-base"
              />
              
              <div className="absolute bottom-4 right-4">
                <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".pdf,.txt,.md"
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 bg-white text-[#5A5A40] border border-[#E5E5DB] rounded-xl hover:bg-[#F5F5F0] transition-all shadow-sm"
                  title="Upload File"
                >
                  <FileUp size={18} />
                </button>
              </div>

              {isDragging && (
                <div className="absolute inset-0 bg-[#5A5A40]/10 backdrop-blur-[2px] rounded-[24px] border-2 border-dashed border-[#5A5A40] flex flex-col items-center justify-center text-[#5A5A40] pointer-events-none">
                  <Upload size={32} className="mb-2 animate-bounce" />
                  <p className="text-sm font-bold">Drop file</p>
                </div>
              )}
            </div>
            {error && (
              <p className="text-xs text-[#A65D43] flex items-center gap-1 font-medium">
                <XCircle size={12} /> {error}
              </p>
            )}
          </div>

          <div className="space-y-8">
            <div>
              <label className="block text-[10px] font-bold text-[#707060] uppercase tracking-[0.2em] mb-4">Difficulty</label>
              <div className="grid grid-cols-1 gap-2">
                {Object.values(Difficulty).map((level) => (
                  <button
                    key={level}
                    onClick={() => setDifficulty(level)}
                    className={`py-3 px-4 rounded-2xl text-sm font-bold transition-all text-left flex items-center justify-between ${
                      difficulty === level 
                        ? 'bg-[#5A5A40] text-white shadow-lg shadow-[#5A5A40]/20' 
                        : 'bg-[#F5F5F0] text-[#707060] hover:bg-[#E5E5DB]'
                    }`}
                  >
                    {level}
                    {difficulty === level && <CheckCircle2 size={16} />}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-[#707060] uppercase tracking-[0.2em] mb-4">Questions: {numQuestions}</label>
              <input 
                type="range" 
                min="1" 
                max="15" 
                value={numQuestions}
                onChange={(e) => setNumQuestions(parseInt(e.target.value))}
                className="w-full h-1.5 bg-[#F5F5F0] rounded-lg appearance-none cursor-pointer accent-[#5A5A40]"
              />
            </div>

            <button
              onClick={() => {
                handleGenerate();
                setActiveView('quiz');
              }}
              disabled={loading || loadingRevision}
              className="w-full py-5 bg-[#5A5A40] text-white rounded-full font-bold flex items-center justify-center gap-2 hover:bg-[#4A4A35] disabled:opacity-50 disabled:cursor-not-allowed transition-all group shadow-xl shadow-[#5A5A40]/10"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" size={20} />
                  Generating Quiz...
                </>
              ) : (
                <>
                  <Sparkles size={20} className="group-hover:scale-110 transition-transform" />
                  Generate Quiz
                </>
              )}
            </button>

            <button
              onClick={async () => {
                await handleGenerateRevision();
                setActiveView('revision');
              }}
              disabled={loading || loadingRevision || loadingWeakness}
              className="w-full py-5 border-2 border-[#5A5A40] text-[#5A5A40] rounded-full font-bold flex items-center justify-center gap-2 hover:bg-[#5A5A40]/5 disabled:opacity-50 disabled:cursor-not-allowed transition-all group"
            >
              {loadingRevision ? (
                <>
                  <Loader2 className="animate-spin" size={20} />
                  Creating Sheet...
                </>
              ) : (
                <>
                  <BookMarked size={20} className="group-hover:scale-110 transition-transform" />
                  Smart Revision Sheet
                </>
              )}
            </button>

            <button
              onClick={async () => {
                await handleGenerateWeakness();
                setActiveView('weakness');
              }}
              disabled={loading || loadingRevision || loadingWeakness}
              className="w-full py-5 border-2 border-[#A65D43] text-[#A65D43] rounded-full font-bold flex items-center justify-center gap-2 hover:bg-[#A65D43]/5 disabled:opacity-50 disabled:cursor-not-allowed transition-all group"
            >
              {loadingWeakness ? (
                <>
                  <Loader2 className="animate-spin" size={20} />
                  Analyzing...
                </>
              ) : (
                <>
                  <AlertTriangle size={20} className="group-hover:scale-110 transition-transform" />
                  Weakness Prediction
                </>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto bg-[#F5F5F0] relative custom-scrollbar">
        <div className="max-w-4xl mx-auto px-12 py-16">
          <AnimatePresence mode="wait">
            {!quiz && !revisionSheet && !weaknessPrediction ? (
              <motion.div 
                key="welcome"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-12"
              >
                <div className="space-y-6">
                  <h2 className="text-7xl font-serif font-bold tracking-tight leading-[1.1]">
                    Master your <br />
                    <span className="italic text-[#5A5A40]">Study Notes</span>
                  </h2>
                  <p className="text-xl text-[#707060] max-w-xl leading-relaxed">
                    Transform any text into a structured assessment mapped to Bloom's Taxonomy. Perfect for students, educators, and lifelong learners.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-8 pt-8">
                  <div className="flex items-start gap-6 p-8 organic-card">
                    <div className="w-14 h-14 rounded-2xl bg-[#5A5A40]/5 flex items-center justify-center text-[#5A5A40] shrink-0 border border-[#5A5A40]/10">
                      <FileText size={28} />
                    </div>
                    <div>
                      <h4 className="text-xl font-bold text-[#2C2C2C] mb-2">Smart Import</h4>
                      <p className="text-[#707060] leading-relaxed">Paste text or upload PDFs/TXT files directly. Our AI extracts the core concepts automatically.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-6 p-8 organic-card">
                    <div className="w-14 h-14 rounded-2xl bg-[#A65D43]/5 flex items-center justify-center text-[#A65D43] shrink-0 border border-[#A65D43]/10">
                      <BrainCircuit size={28} />
                    </div>
                    <div>
                      <h4 className="text-xl font-bold text-[#2C2C2C] mb-2">Taxonomy Mapping</h4>
                      <p className="text-[#707060] leading-relaxed">Questions are categorized from 'Remember' to 'Evaluate', ensuring a comprehensive understanding.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-6 p-8 organic-card">
                    <div className="w-14 h-14 rounded-2xl bg-[#6B8E6B]/5 flex items-center justify-center text-[#6B8E6B] shrink-0 border border-[#6B8E6B]/10">
                      <ClipboardCheck size={28} />
                    </div>
                    <div>
                      <h4 className="text-xl font-bold text-[#2C2C2C] mb-2">Instant Feedback</h4>
                      <p className="text-[#707060] leading-relaxed">Take interactive quizzes with immediate results and detailed explanations for every single question.</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : activeView === 'weakness' && weaknessPrediction ? (
              <motion.div
                key="weakness-content"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-12"
              >
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E5E5DB]">
                  <div className="space-y-2">
                    <span className="text-[#A65D43] text-xs font-bold uppercase tracking-[0.2em] bg-[#A65D43]/5 px-3 py-1 rounded-full border border-[#A65D43]/10">
                      Weakness Prediction
                    </span>
                    <h2 className="text-5xl font-serif font-bold tracking-tight">Strategic Analysis</h2>
                  </div>
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={downloadWeaknessReport}
                      className="px-8 py-4 bg-[#A65D43] text-white rounded-full font-bold text-sm hover:bg-[#8B4E38] transition-all flex items-center gap-2 shadow-xl shadow-[#A65D43]/20"
                    >
                      <Download size={18} />
                      Download Report
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-8">
                    <div className="organic-card p-10 bg-white">
                      <h3 className="text-xl font-bold text-[#2C2C2C] flex items-center gap-2 mb-6">
                        <AlertTriangle size={20} className="text-[#A65D43]" />
                        Common Mistakes
                      </h3>
                      <div className="space-y-6">
                        {weaknessPrediction.common_mistakes.map((m, i) => (
                          <div key={i} className="space-y-2">
                            <h4 className="font-bold text-[#5A5A40]">{m.topic}</h4>
                            <div className="p-4 bg-[#A65D43]/5 rounded-xl border-l-4 border-[#A65D43]">
                              <p className="text-xs font-bold text-[#A65D43] uppercase mb-1">Mistake</p>
                              <p className="text-sm text-[#707060]">{m.mistake}</p>
                            </div>
                            <div className="p-4 bg-[#6B8E6B]/5 rounded-xl border-l-4 border-[#6B8E6B]">
                              <p className="text-xs font-bold text-[#6B8E6B] uppercase mb-1">Correction</p>
                              <p className="text-sm text-[#707060]">{m.correction}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="organic-card p-10 bg-white">
                      <h3 className="text-xl font-bold text-[#2C2C2C] flex items-center gap-2 mb-6">
                        <Zap size={20} className="text-[#5A5A40]" />
                        Common Traps
                      </h3>
                      <div className="space-y-4">
                        {weaknessPrediction.common_traps.map((t, i) => (
                          <div key={i} className="p-6 bg-[#F5F5F0] rounded-2xl border border-[#E5E5DB]">
                            <h4 className="font-bold text-[#2C2C2C] mb-2">{t.trap}</h4>
                            <p className="text-sm text-[#707060] italic">Avoid by: {t.how_to_avoid}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-8">
                    <div className="organic-card p-10 bg-white">
                      <h3 className="text-xl font-bold text-[#2C2C2C] flex items-center gap-2 mb-6">
                        <Sigma size={20} className="text-[#5A5A40]" />
                        Important Formulas
                      </h3>
                      <div className="space-y-4">
                        {weaknessPrediction.important_formulas.map((f, i) => (
                          <div key={i} className="p-6 bg-[#F5F5F0] rounded-2xl border border-[#E5E5DB]">
                            <div className="flex justify-between items-start mb-2">
                              <h4 className="font-bold text-[#2C2C2C]">{f.name}</h4>
                            </div>
                            <p className="text-2xl font-serif text-[#5A5A40] mb-2">{f.formula}</p>
                            <p className="text-xs text-[#707060]">{f.context}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="organic-card p-10 bg-white border-2 border-[#5A5A40]/20">
                      <h3 className="text-xl font-bold text-[#2C2C2C] flex items-center gap-2 mb-6">
                        <Lightbulb size={20} className="text-[#5A5A40]" />
                        5 Memory Tips
                      </h3>
                      <div className="space-y-3">
                        {weaknessPrediction.memory_tips.map((tip, i) => (
                          <div key={i} className="flex items-start gap-3 p-4 bg-[#F5F5F0]/50 rounded-xl">
                            <span className="w-6 h-6 rounded-full bg-[#5A5A40] text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                              {i + 1}
                            </span>
                            <p className="text-sm text-[#707060]">{tip}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="organic-card p-10 bg-[#2C2C2C] text-white">
                      <h3 className="text-xl font-bold flex items-center gap-2 mb-6">
                        <Zap size={20} className="text-[#A65D43]" />
                        3 Rapid Questions
                      </h3>
                      <div className="space-y-6">
                        {weaknessPrediction.rapid_questions.map((q, i) => (
                          <div key={i} className="space-y-2">
                            <p className="text-sm font-bold opacity-60 uppercase tracking-widest">Question {i + 1}</p>
                            <p className="text-lg font-serif">{q.question}</p>
                            <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                              <p className="text-xs font-bold text-[#A65D43] uppercase mb-1">Answer</p>
                              <p className="text-sm opacity-80">{q.answer}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : activeView === 'revision' && revisionSheet ? (
              <motion.div
                key="revision-content"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-12"
              >
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E5E5DB]">
                  <div className="space-y-2">
                    <span className="text-[#5A5A40] text-xs font-bold uppercase tracking-[0.2em] bg-[#5A5A40]/5 px-3 py-1 rounded-full border border-[#5A5A40]/10">
                      Smart Revision
                    </span>
                    <h2 className="text-5xl font-serif font-bold tracking-tight">{revisionSheet.title}</h2>
                  </div>
                  <div className="flex items-center gap-3">
                    {quiz && (
                      <button 
                        onClick={() => setActiveView('quiz')}
                        className="px-6 py-3 border border-[#E5E5DB] rounded-full font-bold text-xs hover:bg-white transition-colors text-[#707060] flex items-center gap-2"
                      >
                        <ClipboardCheck size={16} />
                        Back to Quiz
                      </button>
                    )}
                    <button 
                      onClick={downloadRevisionSheet}
                      className="px-8 py-4 bg-[#5A5A40] text-white rounded-full font-bold text-sm hover:bg-[#4A4A35] transition-all flex items-center gap-2 shadow-xl shadow-[#5A5A40]/20"
                    >
                      <Download size={18} />
                      Download Sheet
                    </button>
                  </div>
                </div>

                <div className="space-y-12">
                  <div className="organic-card p-10 bg-white">
                    <h3 className="text-2xl font-serif font-bold text-[#2C2C2C] mb-4">Summary</h3>
                    <p className="text-lg text-[#707060] leading-relaxed">{revisionSheet.summary}</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-6">
                      <h3 className="text-xl font-bold text-[#2C2C2C] flex items-center gap-2">
                        <BookMarked size={20} className="text-[#5A5A40]" />
                        Key Concepts
                      </h3>
                      <div className="space-y-4">
                        {revisionSheet.key_concepts.map((concept, i) => (
                          <div key={i} className="p-6 bg-white rounded-[24px] border border-[#E5E5DB] hover:border-[#5A5A40]/30 transition-colors">
                            <h4 className="font-bold text-[#5A5A40] mb-2">{concept.term}</h4>
                            <p className="text-sm text-[#707060] leading-relaxed">{concept.definition}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-6">
                      <h3 className="text-xl font-bold text-[#2C2C2C] flex items-center gap-2">
                        <Lightbulb size={20} className="text-[#A65D43]" />
                        Study Tips & Mnemonics
                      </h3>
                      <div className="space-y-4">
                        {revisionSheet.study_tips.map((tip, i) => (
                          <div key={i} className="p-5 bg-[#F5F5F0]/50 rounded-2xl border border-dashed border-[#D1D1C7] text-sm text-[#707060]">
                            {tip}
                          </div>
                        ))}
                        {revisionSheet.mnemonics.map((m, i) => (
                          <div key={i} className="p-5 bg-[#A65D43]/5 rounded-2xl border border-[#A65D43]/10">
                            <span className="text-[10px] font-bold text-[#A65D43] uppercase tracking-widest block mb-1">{m.concept}</span>
                            <p className="text-sm font-serif italic text-[#2C2C2C]">"{m.mnemonic}"</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="organic-card p-10 border-2 border-dashed border-[#E5E5DB]">
                    <h3 className="text-xl font-bold text-[#2C2C2C] mb-6">Practice Prompts</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {revisionSheet.practice_prompts.map((prompt, i) => (
                        <div key={i} className="flex items-start gap-3 p-4 bg-white rounded-xl border border-[#E5E5DB]">
                          <div className="w-6 h-6 rounded-lg bg-[#5A5A40]/10 flex items-center justify-center text-[#5A5A40] shrink-0 text-xs font-bold">
                            {i + 1}
                          </div>
                          <p className="text-sm text-[#707060]">{prompt}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="quiz-content"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-12"
            >
              {/* Quiz Header */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E5E5DB]">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="text-[#5A5A40] text-xs font-bold uppercase tracking-[0.2em] bg-[#5A5A40]/5 px-3 py-1 rounded-full border border-[#5A5A40]/10">
                      {difficulty}
                    </span>
                    <span className="text-[#D1D1C7] text-xs">•</span>
                    <span className="text-[#707060] text-xs font-bold uppercase tracking-[0.2em]">
                      {quiz.questions.length} Questions
                    </span>
                  </div>
                  <h2 className="text-5xl font-serif font-bold tracking-tight">Assessment</h2>
                </div>
                
                <div className="flex items-center gap-3">
                  {revisionSheet && (
                    <button 
                      onClick={() => setActiveView('revision')}
                      className="px-6 py-3 border border-[#E5E5DB] rounded-full font-bold text-xs hover:bg-white transition-colors text-[#707060] flex items-center gap-2"
                    >
                      <BookMarked size={16} />
                      View Revision Sheet
                    </button>
                  )}
                  {!isTakingQuiz && !showResults && (
                    <button 
                      onClick={() => {
                        setIsTakingQuiz(true);
                        setCurrentQuestionIndex(0);
                        setUserAnswers({});
                        const secondsPerQuestion = difficulty === Difficulty.EASY ? 30 : difficulty === Difficulty.MEDIUM ? 45 : 60;
                        setTimeLeft(quiz.questions.length * secondsPerQuestion);
                      }}
                      className="px-10 py-4 bg-[#5A5A40] text-white rounded-full font-bold text-sm hover:bg-[#4A4A35] transition-all flex items-center gap-2 shadow-xl shadow-[#5A5A40]/20"
                    >
                      <ClipboardCheck size={20} />
                      Start Quiz
                    </button>
                  )}
                </div>
              </div>

              {/* Quiz Content */}
              {!isTakingQuiz && !showResults ? (
                <div className="space-y-8">
                  {quiz.questions.map((q, idx) => {
                    const isRevealed = revealedAnswers[q.question_id];
                    return (
                      <div key={q.question_id} className="organic-card p-10 hover:border-[#5A5A40]/30 transition-colors">
                        <div className="flex items-start justify-between mb-8">
                          <div className="flex items-center gap-4">
                            <span className="w-12 h-12 rounded-2xl bg-[#F5F5F0] flex items-center justify-center text-base font-bold text-[#5A5A40] border border-[#E5E5DB]">
                              {idx + 1}
                            </span>
                            <span className="text-[10px] font-bold text-[#707060] uppercase tracking-[0.2em]">
                              {q.type} <span className="mx-2 opacity-30">|</span> {q.blooms_level}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <button 
                              onClick={() => setRevealedAnswers(prev => ({ ...prev, [q.question_id]: !isRevealed }))}
                              className="text-[10px] font-bold text-[#707060] hover:text-[#5A5A40] uppercase tracking-[0.2em] transition-colors border-b border-transparent hover:border-[#5A5A40]"
                            >
                              {isRevealed ? 'Hide Answer' : 'Show Answer'}
                            </button>
                            <span className="text-[10px] font-bold text-[#A65D43] bg-[#A65D43]/5 px-3 py-1 rounded-full uppercase tracking-[0.2em] border border-[#A65D43]/10">
                              {q.topic_tag}
                            </span>
                          </div>
                        </div>
                        <h3 className="text-3xl font-serif font-bold text-[#2C2C2C] mb-8 leading-snug">{q.question}</h3>
                        
                        {q.options && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10">
                            {q.options.map((opt, i) => (
                              <div 
                                key={i} 
                                className={`p-5 rounded-2xl border text-base transition-colors ${
                                  isRevealed && opt === q.correct_answer 
                                    ? 'border-[#6B8E6B] bg-[#6B8E6B]/5 text-[#2D4A2D] font-medium' 
                                    : 'border-[#F5F5F0] bg-[#F5F5F0]/50 text-[#707060]'
                                }`}
                              >
                                <span className="font-bold mr-3 opacity-30">{String.fromCharCode(65 + i)}</span> {opt}
                              </div>
                            ))}
                          </div>
                        )}

                        {isRevealed && (
                          <motion.div 
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="pt-8 border-t border-[#E5E5DB]"
                          >
                            <p className="text-[10px] font-bold text-[#707060] uppercase tracking-[0.2em] mb-4">Explanation</p>
                            <p className="text-lg text-[#707060] italic leading-relaxed font-serif">
                              {q.explanation}
                            </p>
                          </motion.div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : isTakingQuiz && !showResults ? (
                <div className="max-w-3xl mx-auto">
                  <div className="mb-16">
                    <div className="flex justify-between items-center mb-8">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold text-[#707060] uppercase tracking-[0.2em]">
                          Question {currentQuestionIndex + 1} of {quiz.questions.length}
                        </span>
                        <div className={`flex items-center gap-2 text-sm font-bold ${timeLeft !== null && timeLeft < 30 ? 'text-[#A65D43]' : 'text-[#5A5A40]'}`}>
                          <Clock size={16} />
                          {timeLeft !== null ? formatTime(timeLeft) : '--:--'}
                        </div>
                      </div>
                      <div className="h-1.5 w-48 bg-[#E5E5DB] rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-[#5A5A40] transition-all duration-500" 
                          style={{ width: `${((currentQuestionIndex + 1) / quiz.questions.length) * 100}%` }}
                        />
                      </div>
                    </div>
                    <h3 className="text-5xl font-serif font-bold text-[#2C2C2C] leading-[1.2]">
                      {quiz.questions[currentQuestionIndex].question}
                    </h3>
                  </div>

                  <div className="space-y-4 mb-16">
                    {isChoiceType(quiz.questions[currentQuestionIndex].type) ? (
                      (quiz.questions[currentQuestionIndex].options || []).map((opt, i) => (
                        <button
                          key={i}
                          onClick={() => handleAnswerSelect(quiz.questions[currentQuestionIndex].question_id, opt)}
                          className={`w-full p-8 text-left rounded-[32px] border-2 transition-all cursor-pointer relative z-20 ${
                            userAnswers[quiz.questions[currentQuestionIndex].question_id] === opt
                              ? 'border-[#5A5A40] bg-[#5A5A40]/5 text-[#2C2C2C]'
                              : 'border-[#E5E5DB] hover:border-[#5A5A40]/30 bg-white text-[#707060]'
                          }`}
                        >
                          <div className="flex items-center gap-6 pointer-events-none">
                            <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center text-sm font-bold ${
                              userAnswers[quiz.questions[currentQuestionIndex].question_id] === opt
                                ? 'bg-[#5A5A40] border-[#5A5A40] text-white'
                                : 'border-[#E5E5DB] text-[#D1D1C7]'
                            }`}>
                              {String.fromCharCode(65 + i)}
                            </div>
                            <span className="text-xl font-medium">{opt}</span>
                          </div>
                        </button>
                      ))
                    ) : (
                      <div className="relative z-20">
                        <textarea
                          value={userAnswers[quiz.questions[currentQuestionIndex].question_id] || ''}
                          onChange={(e) => handleAnswerSelect(quiz.questions[currentQuestionIndex].question_id, e.target.value)}
                          placeholder="Type your answer here..."
                          className="w-full p-8 rounded-[32px] border-2 border-[#E5E5DB] focus:border-[#5A5A40] outline-none transition-all min-h-[200px] bg-white text-xl font-serif"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex justify-between items-center">
                    <button
                      onClick={() => setCurrentQuestionIndex(prev => Math.max(0, prev - 1))}
                      disabled={currentQuestionIndex === 0}
                      className="px-8 py-3 text-[#707060] font-bold hover:text-[#2C2C2C] disabled:opacity-0 transition-all uppercase tracking-[0.2em] text-[10px]"
                    >
                      Back
                    </button>
                    
                    {currentQuestionIndex === quiz.questions.length - 1 ? (
                      <button
                        onClick={() => setShowResults(true)}
                        className="px-12 py-5 bg-[#2C2C2C] text-white rounded-full font-bold hover:bg-black transition-all shadow-xl"
                      >
                        Finish Quiz
                      </button>
                    ) : (
                      <button
                        onClick={() => setCurrentQuestionIndex(prev => prev + 1)}
                        className="px-12 py-5 bg-[#5A5A40] text-white rounded-full font-bold hover:bg-[#4A4A35] transition-all flex items-center gap-2 shadow-xl shadow-[#5A5A40]/10"
                      >
                        Next <ChevronRight size={24} />
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto space-y-16">
                  {/* Results Summary */}
                  <div className="text-center space-y-8">
                    <div className="inline-flex items-center justify-center w-28 h-28 bg-[#5A5A40]/5 rounded-full text-[#5A5A40] mb-4 border border-[#5A5A40]/10">
                      <Trophy size={56} />
                    </div>
                    <h2 className="text-6xl font-serif font-bold tracking-tight">Quiz Complete!</h2>
                    <div className="space-y-4">
                      <p className="text-[#707060] text-2xl font-medium">You scored {calculateScore()} out of {quiz.questions.length}</p>
                      <p className="text-[#5A5A40] text-8xl font-serif font-bold">
                        {((calculateScore() / quiz.questions.length) * 100).toFixed(0)}%
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-4 pt-8">
                      <button 
                        onClick={() => {
                          setShowResults(false);
                          setIsTakingQuiz(true);
                          setCurrentQuestionIndex(0);
                          setUserAnswers({});
                          setFeedbackSubmitted(false);
                          setRating(0);
                          setFeedback('');
                          const secondsPerQuestion = difficulty === Difficulty.EASY ? 30 : difficulty === Difficulty.MEDIUM ? 45 : 60;
                          setTimeLeft(quiz.questions.length * secondsPerQuestion);
                        }}
                        className="px-10 py-4 border border-[#E5E5DB] rounded-full font-bold text-sm hover:bg-white transition-colors text-[#707060]"
                      >
                        Try Again
                      </button>
                      <button 
                        onClick={() => {
                          setShowResults(false);
                          setIsTakingQuiz(false);
                        }}
                        className="px-10 py-4 border border-[#E5E5DB] rounded-full font-bold text-sm hover:bg-white transition-colors text-[#707060]"
                      >
                        Review Answers
                      </button>
                      <button 
                        onClick={downloadReport}
                        className="px-10 py-4 bg-[#5A5A40] text-white rounded-full font-bold text-sm hover:bg-[#4A4A35] transition-all flex items-center gap-2 shadow-lg shadow-[#5A5A40]/10"
                      >
                        <Download size={18} />
                        Download Report
                      </button>
                    </div>
                  </div>

                  {/* Feedback Form */}
                  <div className="organic-card p-12 text-center space-y-8">
                    {feedbackSubmitted ? (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="space-y-4"
                      >
                        <div className="w-16 h-16 bg-[#6B8E6B]/10 text-[#6B8E6B] rounded-full flex items-center justify-center mx-auto mb-4">
                          <CheckCircle2 size={32} />
                        </div>
                        <h3 className="text-3xl font-serif font-bold">Thank you for your feedback!</h3>
                        <p className="text-[#707060]">Your input helps us improve the learning experience.</p>
                      </motion.div>
                    ) : (
                      <>
                        <div className="space-y-2">
                          <h3 className="text-3xl font-serif font-bold">How was your experience?</h3>
                          <p className="text-[#707060]">Help us improve EduAssess by sharing your thoughts.</p>
                        </div>
                        
                        <div className="flex justify-center gap-3">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              onClick={() => setRating(star)}
                              className="transition-transform hover:scale-110"
                            >
                              <Star 
                                size={40} 
                                className={star <= rating ? "fill-[#5A5A40] text-[#5A5A40]" : "text-[#D1D1C7]"} 
                              />
                            </button>
                          ))}
                        </div>

                        <textarea
                          value={feedback}
                          onChange={(e) => setFeedback(e.target.value)}
                          placeholder="Any specific thoughts or suggestions?"
                          className="w-full p-6 rounded-[24px] border border-[#E5E5DB] focus:border-[#5A5A40] outline-none transition-all min-h-[120px] bg-[#F5F5F0]/50 text-base"
                        />

                        <button
                          onClick={() => setFeedbackSubmitted(true)}
                          disabled={rating === 0}
                          className="px-12 py-4 bg-[#5A5A40] text-white rounded-full font-bold text-sm hover:bg-[#4A4A35] disabled:opacity-50 transition-all shadow-lg shadow-[#5A5A40]/10"
                        >
                          Submit Feedback
                        </button>
                      </>
                    )}
                  </div>

                  {/* Detailed Review */}
                  <div className="space-y-8">
                    <h3 className="text-3xl font-serif font-bold border-b border-[#E5E5DB] pb-8">Detailed Review</h3>
                    {quiz.questions.map((q, idx) => {
                      const isCorrect = userAnswers[q.question_id]?.toLowerCase().trim() === q.correct_answer.toLowerCase().trim();
                      return (
                        <div key={q.question_id} className={`p-10 rounded-[32px] border ${isCorrect ? 'border-[#6B8E6B]/20 bg-[#6B8E6B]/5' : 'border-[#A65D43]/20 bg-[#A65D43]/5'}`}>
                          <div className="flex items-start gap-8">
                            <div className={`mt-1 ${isCorrect ? 'text-[#6B8E6B]' : 'text-[#A65D43]'}`}>
                              {isCorrect ? <CheckCircle2 size={32} /> : <XCircle size={32} />}
                            </div>
                            <div className="flex-1 space-y-6">
                              <p className="text-2xl font-serif font-bold text-[#2C2C2C] leading-snug">{idx + 1}. {q.question}</p>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div>
                                  <span className="text-[10px] font-bold text-[#707060] uppercase tracking-[0.2em] block mb-3">Your Answer</span>
                                  <span className={`text-xl font-medium ${isCorrect ? 'text-[#2D4A2D]' : 'text-[#A65D43]'}`}>
                                    {userAnswers[q.question_id] || '(No answer)'}
                                  </span>
                                </div>
                                {!isCorrect && (
                                  <div>
                                    <span className="text-[10px] font-bold text-[#707060] uppercase tracking-[0.2em] block mb-3">Correct Answer</span>
                                    <span className="text-xl font-medium text-[#2D4A2D]">{q.correct_answer}</span>
                                  </div>
                                )}
                              </div>
                              <div className="pt-8 border-t border-[#2C2C2C]/5">
                                <p className="text-[10px] font-bold text-[#707060] uppercase tracking-[0.2em] mb-3">Explanation</p>
                                <p className="text-lg text-[#707060] leading-relaxed italic font-serif">{q.explanation}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  </div>
  );
}
