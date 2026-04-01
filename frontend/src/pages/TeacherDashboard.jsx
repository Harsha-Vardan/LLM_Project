import React, { useState, useEffect } from 'react';
import { api, useAuth } from '../context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Presentation, Plus, Copy, CheckCircle2, Loader2, LogOut, Trash2, Users } from 'lucide-react';

export default function TeacherDashboard() {
  const { user, logout } = useAuth();
  const [classrooms, setClassrooms] = useState([]);
  const [selectedClassroom, setSelectedClassroom] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [students, setStudents] = useState([]);
  const [newClassName, setNewClassName] = useState('');
  const [loading, setLoading] = useState(true);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState('');
  const [uploadLoading, setUploadLoading] = useState(false);
  const [copiedCode, setCopiedCode] = useState(null);
  const [delayMinutes, setDelayMinutes] = useState(60);
  const [selectedFile, setSelectedFile] = useState(null);

  useEffect(() => {
    fetchClassrooms();
  }, []);

  const fetchClassrooms = async () => {
    try {
      const res = await api.get('/classrooms');
      setClassrooms(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    setCreateLoading(true);
    setCreateError('');
    try {
      const res = await api.post('/classrooms', { name: newClassName });
      setClassrooms([...classrooms, res.data]);
      setNewClassName('');
    } catch (err) {
      console.error(err);
      setCreateError(err.response?.data?.detail || 'Failed to create classroom');
    } finally {
      setCreateLoading(false);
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

  const fetchStudents = async (classroomId) => {
    try {
      const res = await api.get(`/classrooms/${classroomId}/students`);
      setStudents(res.data);
    } catch (err) {
      console.error("Failed to fetch students:", err);
    }
  };

  const openClassroom = (cls) => {
    setSelectedClassroom(cls);
    fetchDocuments(cls.id);
    fetchStudents(cls.id);
  };

  const handleDeleteDoc = async (docId) => {
    if (!window.confirm("Are you sure you want to delete this document?")) return;
    try {
      await api.delete(`/documents/${docId}`);
      setDocuments(documents.filter(d => d.id !== docId));
    } catch (err) {
      console.error("Failed to delete document:", err);
      alert("Failed to delete document.");
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;
    setUploadLoading(true);
    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('delay_minutes', delayMinutes);

    try {
      await api.post(`/documents/upload/${selectedClassroom.id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setSelectedFile(null);
      setDelayMinutes(60);
      fetchDocuments(selectedClassroom.id); // Refresh documents
    } catch (err) {
      console.error("Failed to upload:", err);
    } finally {
      setUploadLoading(false);
    }
  };

  const copyToClipboard = (code) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Navbar */}
      <nav className="border-b bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-100 dark:bg-blue-900/40 rounded-lg">
              <Presentation className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <span className="font-bold text-lg dark:text-white">Teacher Portal</span>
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

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {selectedClassroom ? (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <Button variant="ghost" className="mb-4" onClick={() => setSelectedClassroom(null)}>
              &larr; Back to Classrooms
            </Button>
            
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm">
              <h2 className="text-2xl font-bold mb-2">{selectedClassroom.name}</h2>
              <code className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-3 py-1.5 rounded-lg font-mono text-sm">
                Join Code: {selectedClassroom.join_code}
              </code>

              <div className="mt-8 border-t border-slate-200 dark:border-slate-800 pt-8 grid grid-cols-1 lg:grid-cols-2 gap-12">
                {/* Upload Section */}
                <div>
                  <h3 className="text-lg font-semibold mb-4">Upload Material</h3>
                  <form onSubmit={handleUpload} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-1">Select Document (PDF, DOCX, TXT)</label>
                      <Input 
                        type="file" 
                        accept=".pdf,.docx,.doc,.txt"
                        onChange={(e) => setSelectedFile(e.target.files[0])}
                        className="cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Quiz Delay (in minutes)</label>
                      <Input 
                        type="number" 
                        value={delayMinutes}
                        onChange={(e) => setDelayMinutes(e.target.value)}
                        min="0"
                      />
                      <p className="text-xs text-slate-500 mt-1">Time after upload before students can take the AI quiz.</p>
                    </div>
                    <Button disabled={!selectedFile || uploadLoading} type="submit" className="w-full bg-blue-600 hover:bg-blue-700">
                      {uploadLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
                      {uploadLoading ? "Uploading & Processing..." : "Upload & Generate Quiz"}
                    </Button>
                  </form>
                </div>

                {/* Documents List */}
                <div>
                  <h3 className="text-lg font-semibold mb-4">Class Documents</h3>
                  <div className="space-y-3">
                    {documents.length === 0 ? (
                      <p className="text-slate-500 text-sm">No documents uploaded yet.</p>
                    ) : (
                      documents.map(doc => (
                        <div key={doc.id} className="group/doc p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex justify-between items-center transition-colors hover:border-red-200 dark:hover:border-red-900">
                          <div className="flex flex-col">
                            <span className="font-medium text-slate-900 dark:text-white line-clamp-1">{doc.filename}</span>
                            <span className={`text-xs mt-1 font-semibold ${doc.status === 'PROCESSED' ? 'text-green-500' : doc.status === 'FAILED' ? 'text-red-500' : 'text-amber-500'}`}>
                              {doc.status}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-slate-500">
                              {new Date(doc.uploaded_at + 'Z').toLocaleDateString()}
                            </span>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/30 opacity-0 group-hover/doc:opacity-100 transition-opacity"
                              onClick={() => handleDeleteDoc(doc.id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Students List */}
                <div className="col-span-1 lg:col-span-2 mt-4 pt-8 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="text-lg font-semibold mb-6 flex items-center text-slate-900 dark:text-white">
                    <Users className="w-5 h-5 mr-2 text-blue-500" />
                    Enrolled Students ({students.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {students.length === 0 ? (
                      <p className="text-slate-500 text-sm">No students have joined yet.</p>
                    ) : (
                      students.map(student => (
                        <div key={student.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-blue-600 font-bold text-lg">
                            {student.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="flex flex-col">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">{student.name}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
              <div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Your Classrooms</h1>
                <p className="text-slate-500 mt-1">Manage your active classes and invite students.</p>
              </div>
              
              <div className="flex flex-col items-end w-full md:w-auto">
                <form onSubmit={handleCreate} className="flex gap-2 w-full">
                  <Input 
                    placeholder="e.g. Data Structures 101" 
                    value={newClassName}
                    onChange={(e) => setNewClassName(e.target.value)}
                    className="w-full sm:w-64"
                  />
                  <Button disabled={createLoading || !newClassName.trim()} type="submit" className="bg-blue-600 hover:bg-blue-700">
                    {createLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4 mr-1" />}
                    Create
                  </Button>
                </form>
                {createError && <p className="text-red-500 text-xs mt-1 self-start">{createError}</p>}
              </div>
            </div>

            {loading ? (
              <div className="flex justify-center items-center h-64">
                <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
              </div>
            ) : classrooms.length === 0 ? (
              <div className="text-center py-24 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-800">
                <Presentation className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-1">No classrooms yet</h3>
                <p className="text-slate-500 mb-4 text-sm">Create your first class to start teaching smarter.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {classrooms.map((cls) => (
                  <div key={cls.id} className="group flex flex-col justify-between bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm hover:shadow-md transition-all">
                    <div>
                      <div className="flex justify-between items-start mb-4">
                        <h3 className="font-semibold text-lg text-slate-900 dark:text-white line-clamp-1">{cls.name}</h3>
                        <div className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 text-xs font-semibold">
                          Class
                        </div>
                      </div>
                      <div className="mt-6 flex flex-col gap-2">
                        <span className="text-xs uppercase tracking-wider font-semibold text-slate-400">Join Code</span>
                        <div className="flex items-center gap-2">
                          <code className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-3 py-1.5 rounded-lg flex-1 font-mono text-sm border dark:border-slate-700">
                            {cls.join_code}
                          </code>
                          <Button size="icon" variant="outline" onClick={() => copyToClipboard(cls.join_code)} className="h-8 w-8 shrink-0">
                            {copiedCode === cls.join_code ? <CheckCircle2 className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                          </Button>
                        </div>
                      </div>
                    </div>
                    <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
                      <Button onClick={() => openClassroom(cls)} variant="ghost" className="w-full justify-between group-hover:bg-blue-50 dark:group-hover:bg-blue-900/20 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                        Open Dashboard <span>&rarr;</span>
                      </Button>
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
