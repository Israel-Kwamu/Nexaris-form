import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { InputField } from '../components/FormFields';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (response.ok) {
        localStorage.setItem('adminToken', data.token);
        navigate('/admin');
      } else {
        setError(data.error || 'Failed to login');
      }
    } catch (err) {
      setError('Network error');
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#000] p-6 lg:p-12">
      <div className="bg-[#050505] p-8 md:p-12 border border-[#111] w-full max-w-sm">
        <h1 className="text-2xl font-serif text-white mb-8 tracking-tight">Admin<br/>Login.</h1>
        <form onSubmit={handleLogin}>
          <InputField 
            label="Email" 
            name="email" 
            type="email" 
            value={email} 
            onChange={(e) => setEmail(e.target.value)} 
            required 
          />
          <InputField 
            label="Password" 
            name="password" 
            type="password" 
            value={password} 
            onChange={(e) => setPassword(e.target.value)} 
            required 
          />
          {error && <p className="text-red-500 text-xs mb-4">{error}</p>}
          <button 
            type="submit" 
            className="w-full py-4 bg-[#c5a059] text-black text-[10px] uppercase tracking-[0.3em] font-bold hover:bg-white transition-all transform active:scale-95 shadow-xl"
          >
            Authenticate
          </button>
        </form>
      </div>
    </div>
  )
}
