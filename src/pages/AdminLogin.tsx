import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../lib/firebase';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

export default function AdminLogin() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      
      if (result.user) {
        // Check if user is in authorized admins collection
        const adminRef = doc(db, 'admins', result.user.email || '');
        const adminSnap = await getDoc(adminRef);

        if (adminSnap.exists() || result.user.email === 'kwamuisrael@gmail.com') {
          navigate('/admin');
        } else {
          await auth.signOut();
          setError('Unauthorized access. Your email is not on the admin list.');
        }
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#000] p-6 lg:p-12">
      <div className="bg-[#050505] p-8 md:p-12 border border-[#111] w-full max-w-sm text-center">
        <h1 className="text-3xl font-serif font-bold text-white mb-2 tracking-tight">Admin Portal.</h1>
        <p className="text-[10px] uppercase tracking-[0.3em] text-[#444] mb-12 font-black italic">Secure Access Required</p>
        
        <div className="space-y-6">
          <p className="text-sm text-[#888] font-medium leading-relaxed">
            Please authenticate using your authorized Google workspace account to access the lead management dashboard.
          </p>
          
          {error && (
            <div className="p-4 bg-red-500/5 border border-red-500/20">
              <p className="text-red-500 text-[10px] uppercase tracking-widest font-black">{error}</p>
            </div>
          )}

          <button 
            onClick={handleGoogleLogin} 
            disabled={loading}
            className="w-full py-4 bg-white text-black text-[10px] uppercase tracking-[0.3em] font-black hover:bg-[#c5a059] transition-all transform active:scale-95 shadow-xl flex items-center justify-center gap-3 disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : (
              <>
                <img src="https://www.google.com/favicon.ico" alt="Google" className="w-4 h-4" />
                Sign in with Google
              </>
            )}
          </button>
        </div>
        
        <div className="mt-12 pt-8 border-t border-[#111]">
          <p className="text-[9px] uppercase tracking-[0.4em] text-[#222]">Protected by Industry Standard Encryption</p>
        </div>
      </div>
    </div>
  )
}
