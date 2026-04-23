import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { Mail, Lock, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Register = () => {
  const { login } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const { data } = await axios.post('http://localhost:5000/api/auth/register', {
        name,
        email,
        password
      });

      login(data);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create account');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] flex flex-col justify-center items-center p-4 font-sans">

      {/* Branding */}
      <div className="flex items-center gap-2 mb-10">
        <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-xl">
          V
        </div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">VectorTask</h1>
      </div>

      {/* Header text */}
      <div className="text-center mb-8">
        <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mb-3">Create an Account</h2>
        <p className="text-slate-600 text-[15px]">Join the Workspace and start managing your projects.</p>
      </div>

      {/* Main Form Card */}
      <div className="bg-white p-8 sm:p-10 rounded-2xl w-full max-w-[440px] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100/50">
        <form onSubmit={handleRegister} className="space-y-6">

          {error && (
            <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-100 flex items-center justify-center font-medium">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-[11px] font-bold text-slate-700 tracking-wider uppercase mb-1">
              Full Name
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <User size={18} className="text-slate-400" />
              </div>
              <input
                type="text"
                required
                className="block w-full pl-10 pr-3 py-3 bg-[#f5f6fa] border-none rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 sm:text-sm font-medium transition-colors"
                placeholder="Alex Sterling"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-bold text-slate-700 tracking-wider uppercase mb-1">
              Email Address
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Mail size={18} className="text-slate-400" />
              </div>
              <input
                type="email"
                required
                className="block w-full pl-10 pr-3 py-3 bg-[#f5f6fa] border-none rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 sm:text-sm font-medium transition-colors"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-bold text-slate-700 tracking-wider uppercase mb-1">
              Password
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Lock size={18} className="text-slate-400" />
              </div>
              <input
                type="password"
                required
                className="block w-full pl-10 pr-3 py-3 bg-[#f5f6fa] border-none rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 sm:text-sm font-medium tracking-widest transition-colors"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
              />
            </div>
            <p className="text-[10px] text-slate-400 font-medium">Must be at least 6 characters long.</p>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex justify-center py-3.5 px-4 border border-transparent rounded-xl shadow-sm text-[15px] font-bold text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all mt-8"
          >
            {isLoading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>
      </div>

      <p className="mt-8 text-center text-sm text-slate-600 font-medium">
        Already have an account?{' '}
        <Link to="/login" className="font-bold text-indigo-600 hover:text-indigo-500 hover:underline">
          Sign in
        </Link>
      </p>

      {/* Signature */}
      <div className="fixed bottom-6 right-8 flex items-center gap-1.5 opacity-80 hover:opacity-100 transition-opacity cursor-default select-none hidden md:flex">
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">Architected with</span>
        <span className="text-indigo-600 text-xs animate-pulse">💙</span>
        <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-[0.2em]">by Varun</span>
      </div>
    </div>
  );
};

export default Register;
