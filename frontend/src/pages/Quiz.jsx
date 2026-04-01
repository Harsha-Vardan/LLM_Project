import React, { useState, useEffect } from 'react';
import { api, useAuth } from '../context/AuthContext';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react';

export default function Quiz() {
  const { docId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [document, setDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState({});
  const [descAnswers, setDescAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  
  const [evaluationLoading, setEvaluationLoading] = useState(false);
  const [aiFeedback, setAiFeedback] = useState(null);
  const [checkedPoints, setCheckedPoints] = useState({});
  const [rubricScores, setRubricScores] = useState({});

  useEffect(() => {
    fetchDocument();
  }, [docId]);

  const fetchDocument = async () => {
    try {
      const res = await api.get(`/documents/${docId}`);
      // Quiz is locked, missing, or already completed
      if (!res.data.quiz_data || (res.data.completed_by && res.data.completed_by.includes(user?.id))) {
        navigate('/dash');
      } else {
        setDocument(res.data);
      }
    } catch (err) {
      console.error(err);
      navigate('/dash');
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (qIdx, option) => {
    if (submitted) return;
    setAnswers({ ...answers, [qIdx]: option });
  };

  const handleSubmit = async () => {
    let finalScore = 0;
    const questions = document.quiz_data.questions;
    questions.forEach((q, i) => {
      if (answers[i] === q.answer) {
        finalScore += 1;
      }
    });
    setScore(finalScore);
    setSubmitted(true);
    
    try {
      await api.post(`/documents/${docId}/submit`);
    } catch (err) {
      console.error(err);
    }
    
    // Call AI Evaluation if there are desc answers
    const descQuestions = document.quiz_data.descriptive_questions || [];
    if (descQuestions.length > 0) {
      setEvaluationLoading(true);
      try {
        const payload = {
          answers: descQuestions.map((dq, i) => ({
            question: dq.question,
            suggested_answer: dq.suggested_answer || "",
            student_answer: descAnswers[i] || ""
          }))
        };
        const evalRes = await api.post(`/documents/${docId}/evaluate_descriptive`, payload);
        setAiFeedback(evalRes.data.feedback_text);
      } catch (err) {
        setAiFeedback("Failed to load AI evaluation.");
      } finally {
        setEvaluationLoading(false);
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex justify-center items-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  const questions = document.quiz_data?.questions || [];
  const descQuestions = document.quiz_data?.descriptive_questions || [];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-8">
      <div className="max-w-3xl mx-auto">
        <Button variant="ghost" className="mb-6" onClick={() => navigate('/dash')}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Dashboard
        </Button>
        
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 shadow-sm border border-slate-200 dark:border-slate-800">
          <div className="mb-8 border-b pb-6">
            <h1 className="text-3xl font-bold mb-2">Quiz: {document.filename}</h1>
            <p className="text-slate-500">Test your knowledge from the uploaded material.</p>
          </div>

          {submitted && (
            <div className="mb-8 p-6 bg-green-50 rounded-2xl border border-green-200 text-center">
              <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-2" />
              <h2 className="text-2xl font-bold text-green-900">Quiz Completed!</h2>
              <p className="text-green-700 text-lg mt-1">You scored {score} out of {questions.length}</p>
            </div>
          )}

          <div className="space-y-12">
            {questions.map((q, qIdx) => (
              <div key={qIdx} className="space-y-4">
                <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200">
                  {qIdx + 1}. {q.question}
                </h3>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {q.options.map((opt, oIdx) => {
                    const isSelected = answers[qIdx] === opt;
                    const isCorrect = q.answer === opt;
                    
                    let btnClass = "justify-start h-auto py-3 px-4 text-left whitespace-normal border transition-colors rounded-md font-medium text-sm ";
                    if (submitted) {
                      if (isCorrect) btnClass += "bg-green-100 border-green-500 text-green-900";
                      else if (isSelected && !isCorrect) btnClass += "bg-red-100 border-red-500 text-red-900";
                      else btnClass += "bg-slate-50 border-slate-200 opacity-50";
                    } else {
                      if (isSelected) btnClass += "bg-indigo-100 border-indigo-500 ring-1 ring-indigo-500 text-indigo-900";
                      else btnClass += "bg-white border-slate-200 hover:border-indigo-300 hover:bg-slate-50 text-slate-800";
                    }

                    return (
                      <button
                        key={oIdx}
                        className={btnClass}
                        onClick={() => handleSelect(qIdx, opt)}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {descQuestions.length > 0 && (
            <div className="mt-16 pt-12 border-t border-slate-200 dark:border-slate-800 space-y-12">
              <div className="mb-8">
                <h2 className="text-2xl font-bold mb-2">Part 2: Short Answer</h2>
                <p className="text-slate-500">Provide descriptive answers to the following questions.</p>
              </div>
              
              {descQuestions.map((q, qIdx) => (
                <div key={qIdx} className="space-y-4">
                  <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200">
                    {qIdx + 1}. {q.question}
                  </h3>
                  
                  <textarea
                    className="w-full h-32 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 resize-none focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="Type your answer here..."
                    value={descAnswers[qIdx] || ""}
                    onChange={(e) => setDescAnswers({ ...descAnswers, [qIdx]: e.target.value })}
                    disabled={submitted}
                  />

                  {submitted && (
                    <div className="mt-6 p-6 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-800 space-y-6">
                      
                      <div>
                        <h4 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-2">AI Suggested Answer</h4>
                        <div className="text-slate-800 dark:text-slate-200 leading-relaxed bg-white dark:bg-slate-900 p-4 rounded-lg border border-slate-200 dark:border-slate-800">
                          {q.suggested_answer}
                        </div>
                      </div>

                      {q.key_points && q.key_points.length > 0 && (
                        <div>
                          <h4 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-3">Key Points Checklist</h4>
                          <div className="space-y-2">
                            {q.key_points.map((point, pIdx) => (
                              <label key={pIdx} className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                                <input 
                                  type="checkbox" 
                                  className="mt-1 w-4 h-4 text-indigo-600 rounded cursor-pointer"
                                  checked={checkedPoints[`${qIdx}-${pIdx}`] || false}
                                  onChange={(e) => setCheckedPoints({ ...checkedPoints, [`${qIdx}-${pIdx}`]: e.target.checked })}
                                />
                                <span className="text-sm text-slate-700 dark:text-slate-300 leading-tight">
                                  {point}
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                        <h4 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4 border-b border-slate-200 dark:border-slate-800 pb-2">Evaluate Yourself</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          {['Concept', 'Reasoning', 'Terminology'].map(criteria => (
                            <div key={criteria} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                              <span className="text-xs font-bold text-slate-500 block mb-3 text-center">{criteria}</span>
                              <div className="flex justify-center gap-2">
                                {[0, 1, 2, 3].map(s => (
                                  <button
                                    key={s}
                                    onClick={() => setRubricScores({ ...rubricScores, [`${qIdx}-${criteria}`]: s })}
                                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                                      rubricScores[`${qIdx}-${criteria}`] === s 
                                        ? 'bg-indigo-600 text-white' 
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700'
                                    }`}
                                  >
                                    {s}
                                  </button>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {submitted && evaluationLoading && (
             <div className="mt-12 p-6 flex flex-col items-center justify-center gap-4 text-indigo-600 bg-indigo-50 border border-indigo-200 rounded-2xl">
               <Loader2 className="w-8 h-8 animate-spin" /> 
               <span className="font-semibold animate-pulse">AI is writing personalized feedback on your answers...</span>
             </div>
          )}

          {submitted && aiFeedback && (
             <div className="mt-12 p-8 bg-blue-50 dark:bg-blue-900/20 text-blue-900 dark:text-blue-100 rounded-2xl border border-blue-200 dark:border-blue-800">
                <h3 className="font-bold text-xl mb-6 flex items-center"><Sparkles className="w-6 h-6 mr-3 text-amber-500" /> AI Feedback on your Answers</h3>
                <div className="whitespace-pre-wrap text-sm leading-relaxed">{aiFeedback}</div>
             </div>
          )}

          {!submitted && (
            <div className="mt-12 pt-6 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <Button 
                onClick={handleSubmit} 
                className="bg-indigo-600 hover:bg-indigo-700 px-8 py-6 text-lg"
              >
                Submit Quiz
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
