import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../lib/firebase';
import { signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword, User } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { InputField } from '../components/FormFields';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const verifyAdminAndNavigate = async (user: User) => {
    // Check if user is in authorized admins collection
    const adminRef = doc(db, 'admins', user.email || '');
    const adminSnap = await getDoc(adminRef);

    if (adminSnap.exists() || user.email === 'kwamuisrael@gmail.com') {
      // Bootstrap admin if it's the owner and doesn't exist
      if (!adminSnap.exists() && user.email === 'kwamuisrael@gmail.com') {
        try {
          await setDoc(adminRef, {
            email: user.email,
            role: 'owner',
            createdAt: serverTimestamp(),
            lastLogin: serverTimestamp()
          });
        } catch (e) {
          console.error("Failed to bootstrap admin", e);
          // Continue anyway because rules allow it by email
        }
      }
      navigate('/admin');
    } else {
      await auth.signOut();
      setError('Unauthorized access. Your email is not on the admin list.');
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      
      if (result.user) {
        await verifyAdminAndNavigate(result.user);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      if (result.user) {
        await verifyAdminAndNavigate(result.user);
      }
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        setError('Invalid email or password.');
      } else {
        setError(err.message || 'Login failed');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#000] p-6 lg:p-12">
      <div className="bg-[#050505] p-8 md:p-12 border border-[#111] w-full max-w-sm text-center">
        <h1 className="text-3xl font-serif font-bold text-white mb-2 tracking-tight">Admin Portal.</h1>
        <p className="text-[10px] uppercase tracking-[0.3em] text-[#444] mb-12 font-black italic">Secure Access Required</p>
        
        <div className="space-y-6 text-left">
          <form onSubmit={handleEmailLogin} className="space-y-4">
            <InputField 
              label="Admin Email" 
              type="email" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              required 
            />
            <InputField 
              label="Password" 
              type="password" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              required 
            />
            
            <button 
              type="submit" 
              disabled={loading}
              className="w-full py-4 bg-[#c5a059] text-black text-[10px] uppercase tracking-[0.3em] font-black hover:bg-white transition-all transform active:scale-95 shadow-xl disabled:opacity-50"
            >
              {loading ? 'Processing...' : 'Authenticate'}
            </button>
          </form>

          <div className="relative flex items-center py-4">
            <div className="flex-grow border-t border-[#111]"></div>
            <span className="flex-shrink mx-4 text-[9px] uppercase tracking-widest text-[#333] font-black">OR</span>
            <div className="flex-grow border-t border-[#111]"></div>
          </div>

          {error && (
            <div className="p-4 bg-red-500/5 border border-red-500/20 text-center">
              <p className="text-red-500 text-[10px] uppercase tracking-widest font-black">{error}</p>
            </div>
          )}

          <button 
            onClick={handleGoogleLogin} 
            disabled={loading}
            className="w-full py-4 bg-white text-black text-[10px] uppercase tracking-[0.3em] font-black hover:bg-[#c5a059] transition-all transform active:scale-95 shadow-xl flex items-center justify-center gap-3 disabled:opacity-50"
          >
            <img src="https://www.google.com/favicon.ico" alt="Google" className="w-4 h-4" />
            Sign in with Google
          </button>
        </div>
        
        <div className="mt-12 pt-8 border-t border-[#111]">
          <p className="text-[9px] uppercase tracking-[0.4em] text-[#222] font-black">Protected by Industry Standard Encryption</p>
        </div>
      </div>
    </div>
  )
}
