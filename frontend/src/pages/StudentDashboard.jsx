import React, { useState, useEffect } from 'react';
import { api, useAuth } from '../context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BookOpen, UserPlus, FileText, Loader2, LogOut, Search } from 'lucide-react';

export default function StudentDashboard() {
  const { user, logout } = useAuth();
  const [classrooms, setClassrooms] = useState([]);
  const [selectedClassroom, setSelectedClassroom] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [joinCode, setJoinCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [joinLoading, setJoinLoading] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(new Date().getTime());

  useEffect(() => {
    fetchJoinedClasses();
    const interval = setInterval(() => setNow(new Date().getTime()), 1000);
    return () => clearInterval(interval);
  }, []);

  const fetchJoinedClasses = async () => {
    try {
      const res = await api.get('/classrooms');
      setClassrooms(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoinLoading(true);
    setError('');
    try {
      const res = await api.post(`/classrooms/join/${joinCode.trim()}`);
      setClassrooms([...classrooms, res.data]);
      setJoinCode('');
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid code or already joined.');
    } finally {
      setJoinLoading(false);
    }
  };

  const fetchDocuments = async (classroomId) => {
    try {
      const res = await api.get(`/documents/class/${classroomId}`);
      setDocuments(res.data);
    } catch (err) {
      console.error("Failed to fetch documents:", err);
    }
  };

  const openClassroom = (cls) => {
    setSelectedClassroom(cls);
    fetchDocuments(cls.id);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Navbar */}
      <nav className="border-b bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-indigo-100 dark:bg-indigo-900/40 rounded-lg">
              <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <span className="font-bold text-lg dark:text-white">Student Portal</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm font-medium text-slate-500 hidden sm:block">
              {user?.name}
            </div>
            <Button variant="ghost" size="sm" onClick={logout} className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30">
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {selectedClassroom ? (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <Button variant="ghost" className="mb-4" onClick={() => setSelectedClassroom(null)}>
              &larr; Back to Classes
            </Button>
            
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm">
              <h2 className="text-2xl font-bold mb-6">{selectedClassroom.name}</h2>
              
              <div className="space-y-6">
                <h3 className="text-lg font-semibold">Learning Materials</h3>
                {documents.length === 0 ? (
                  <p className="text-slate-500 text-sm">Waiting for your teacher to upload materials.</p>
                ) : (
                  documents.map(doc => {
                    const unlockStr = doc.unlock_time.endsWith('Z') ? doc.unlock_time : doc.unlock_time + 'Z';
                    const unlockTime = new Date(unlockStr).getTime();
                    const isUnlocked = now >= unlockTime;
                    const timeLeftMs = Math.max(0, unlockTime - now);
                    const minutesLeft = Math.floor(timeLeftMs / 60000);
                    const secondsLeft = Math.floor((timeLeftMs % 60000) / 1000);
                    const hasCompleted = doc.completed_by?.includes(user?.id);

                    return (
                      <div key={doc.id} className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
                        <div className="flex justify-between items-start mb-4">
                          <h4 className="font-bold text-lg text-slate-900 dark:text-white">{doc.filename}</h4>
                          {doc.status === 'FAILED' ? (
                            <span className="text-xs bg-red-100 text-red-800 px-2 py-1 rounded-full font-semibold">Processing Failed</span>
                          ) : doc.status !== 'PROCESSED' ? (
                            <span className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded-full font-semibold">Processing AI Summary...</span>
                          ) : null}
                        </div>
                        
                        {doc.status === 'PROCESSED' && (
                          <div className="mb-6 bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700">
                            <h5 className="text-xs font-bold uppercase tracking-wider text-indigo-500 mb-2">AI Generated Summary</h5>
                            <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{doc.summary}</p>
                          </div>
                        )}

                        <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 pt-4 mt-4">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-slate-500">Evaluation:</span>
                            {hasCompleted ? (
                              <span className="text-sm font-bold text-green-600">Completed!</span>
                            ) : !isUnlocked ? (
                              <span className="text-sm font-bold text-amber-500">
                                Unlocks in {minutesLeft}m {secondsLeft}s
                              </span>
                            ) : (
                              <span className="text-sm font-bold text-green-500">Unlocked!</span>
                            )}
                          </div>
                          
                          {hasCompleted ? (
                            <Button disabled className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-500 font-bold border-green-200 dark:border-green-800">
                              <CheckCircle2 className="w-4 h-4 mr-2" /> Completed
                            </Button>
                          ) : (
                            <Button 
                              disabled={!isUnlocked || doc.status !== 'PROCESSED'} 
                              onClick={() => window.location.href = `/quiz/${doc.id}`}
                              className={isUnlocked ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-slate-300 dark:bg-slate-700'}
                            >
                              Take Quiz
                            </Button>
                          )}

                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Header Area */}
            <div className="flex flex-col md:flex-row md:items-start justify-between mb-8 gap-4">
              <div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">My Classes</h1>
                <p className="text-slate-500 mt-1">Access your learning materials and pending quizzes.</p>
              </div>
              
              <div className="w-full md:w-auto relative">
                <form onSubmit={handleJoin} className="flex gap-2">
                  <Input 
                    placeholder="Enter 6-digit Join Code" 
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    className="w-full md:w-64 tracking-wider uppercase"
                    maxLength={6}
                  />
                  <Button disabled={joinLoading || !joinCode.trim()} type="submit" className="bg-indigo-600 hover:bg-indigo-700">
                    {joinLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4 mr-1" />}
                    Join
                  </Button>
                </form>
                {error && <p className="text-red-500 text-xs mt-2 absolute">{error}</p>}
              </div>
            </div>

            {/* Dashboard Grid */}
            {loading ? (
              <div className="flex justify-center items-center h-64">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
              </div>
            ) : classrooms.length === 0 ? (
              <div className="text-center py-24 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-800">
                <Search className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-1">Not enrolled in any classes</h3>
                <p className="text-slate-500 mb-4 text-sm">Ask your teacher for a join code to get started.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {classrooms.map((cls) => (
                  <div key={cls.id} className="group relative overflow-hidden bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                    <div className="h-2 bg-gradient-to-r from-indigo-500 to-purple-500 w-full"></div>
                    <div className="p-6">
                      <div className="flex items-start gap-4 mb-4">
                        <div className="p-3 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-xl">
                          <FileText className="w-6 h-6" />
                        </div>
                        <div>
                          <h3 className="font-bold text-lg text-slate-900 dark:text-white line-clamp-2 leading-tight">{cls.name}</h3>
                          <p className="text-xs text-slate-500 mt-1">Instructor ID: ...{cls.teacher_id.slice(-4)}</p>
                        </div>
                      </div>
                      
                      <div className="mt-6 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                        <div className="text-xs font-semibold text-slate-500 flex items-center">
                           <span className="w-2 h-2 rounded-full bg-orange-400 mr-2"></span> Materials Inside
                        </div>
                        <Button onClick={() => openClassroom(cls)} variant="ghost" size="sm" className="h-8 hover:bg-white dark:hover:bg-slate-800 shadow-sm text-indigo-600 font-medium">
                          Enter
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

      </main>
    </div>
  );
}
