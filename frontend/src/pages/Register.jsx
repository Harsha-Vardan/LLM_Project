import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Link, useNavigate } from 'react-router-dom';
import { BrainCircuit, Loader2, User, GraduationCap } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('STUDENT'); // Default
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(name, email, password, role);
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to register.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-900 via-slate-900 to-black flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-grid-white/[0.02] bg-[size:50px_50px]" />
      
      <div className="w-full max-w-md bg-white/[0.03] backdrop-blur-xl border border-white/10 rounded-2xl p-8 shadow-2xl relative z-10 transition-all duration-300 hover:shadow-blue-500/10 hover:border-white/20">
        
        <div className="flex justify-center mb-6">
          <div className="p-3 bg-blue-500/20 rounded-xl ring-1 ring-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.5)]">
            <BrainCircuit className="w-8 h-8 text-blue-400" />
          </div>
        </div>

        <h2 className="text-3xl font-bold text-center text-white mb-2 tracking-tight">Join Smart Classroom</h2>
        <p className="text-center text-slate-400 mb-6 text-sm">Choose your path and start leaning smarter.</p>

        {error && (
          <div className="p-3 mb-6 flex items-center justify-center rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm animate-in fade-in zoom-in duration-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          
          <div className="grid grid-cols-2 gap-4 mb-2">
            <div 
              onClick={() => setRole('STUDENT')}
              className={cn(
                "cursor-pointer flex flex-col items-center justify-center p-4 rounded-xl border transition-all duration-200 group",
                role === 'STUDENT' ? "bg-blue-500/20 border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.3)]" : "bg-slate-900/50 border-slate-700 hover:border-slate-500"
              )}
            >
              <User className={cn("w-6 h-6 mb-2", role === 'STUDENT' ? "text-blue-400" : "text-slate-400 group-hover:text-slate-300")} />
              <span className={cn("text-xs font-semibold", role === 'STUDENT' ? "text-blue-400" : "text-slate-400")}>STUDENT</span>
            </div>
            <div 
              onClick={() => setRole('TEACHER')}
              className={cn(
                "cursor-pointer flex flex-col items-center justify-center p-4 rounded-xl border transition-all duration-200 group",
                role === 'TEACHER' ? "bg-blue-500/20 border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.3)]" : "bg-slate-900/50 border-slate-700 hover:border-slate-500"
              )}
            >
              <GraduationCap className={cn("w-6 h-6 mb-2", role === 'TEACHER' ? "text-blue-400" : "text-slate-400 group-hover:text-slate-300")} />
              <span className={cn("text-xs font-semibold", role === 'TEACHER' ? "text-blue-400" : "text-slate-400")}>TEACHER</span>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Full Name</label>
            <Input 
              type="text" 
              required 
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bg-slate-900/50 border-slate-700 text-white placeholder-slate-500 focus-visible:ring-blue-500 h-11" 
              placeholder="John Doe" 
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Email Address</label>
            <Input 
              type="email" 
              required 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-slate-900/50 border-slate-700 text-white placeholder-slate-500 focus-visible:ring-blue-500 h-11" 
              placeholder="name@example.com" 
            />
          </div>
          
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Password</label>
            <Input 
              type="password" 
              required 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bg-slate-900/50 border-slate-700 text-white placeholder-slate-500 focus-visible:ring-blue-500 h-11" 
              placeholder="••••••••" 
            />
          </div>

          <Button 
            disabled={loading} 
            className="w-full h-12 bg-blue-600 hover:bg-blue-500 text-white font-medium shadow-[0_0_20px_rgba(37,99,235,0.3)] hover:shadow-[0_0_25px_rgba(59,130,246,0.5)] transition-all duration-300 mt-2"
          >
            {loading ? <Loader2 className="animate-spin mr-2" /> : null}
            {loading ? 'Registering...' : 'Create Account'}
          </Button>
        </form>

        <p className="mt-8 text-center text-sm text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="text-blue-400 hover:text-blue-300 font-medium transition-colors">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
