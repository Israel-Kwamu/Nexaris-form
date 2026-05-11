import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../lib/firebase';
import { signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword, User, sendEmailVerification } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';                
import { InputField } from '../components/FormFields';
import { Sun, Moon } from 'lucide-react';
import { Logo } from '../components/Logo';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('adminTheme') as 'dark' | 'light') || 'dark';
  });
  const navigate = useNavigate();

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    localStorage.setItem('adminTheme', newTheme);
  };

  const verifyAdminAndNavigate = async (user: User) => {
    // Check if user is in authorized admins collection
    const adminRef = doc(db, 'admins', user.email || '');
    let adminSnap;
    try {
      adminSnap = await getDoc(adminRef);
    } catch (e) {
      handleFirestoreError(e, OperationType.GET, `admins/${user.email}`);
      return;
    }

    if (adminSnap.exists() || user.email === 'kwamuisrael@gmail.com') {
      if (!user.emailVerified) {
        try {
          await sendEmailVerification(user);
          await auth.signOut();
          setError('Verification email sent! Please verify your email before accessing the dashboard.');
        } catch (e) {
          console.error("Failed to send verification email", e);
          setError('Failed to send verification email. Please try again or contact support.');
          await auth.signOut();
        }
        return;
      }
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
          handleFirestoreError(e, OperationType.CREATE, `admins/${user.email}`);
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
    <div className={`min-h-screen flex items-center justify-center transition-colors duration-500 p-6 lg:p-12 ${theme === 'dark' ? 'bg-[#000]' : 'bg-[#fafafa]'}`}>
      <div className={`relative p-8 md:p-12 border w-full max-w-sm text-center transition-colors shadow-[0_30px_60px_rgba(0,0,0,0.5)] ${theme === 'dark' ? 'bg-[#050505] border-[#111]' : 'bg-white border-[#eee]'}`}>
        <div className="flex justify-center mb-10">
          <Logo theme={theme} />
        </div>
        <button 
          onClick={toggleTheme}
          className={`absolute top-4 right-4 p-2 transition-all border rounded-md ${theme === 'dark' ? 'border-[#222] text-[#666] hover:text-[#c5a059] hover:border-[#c5a059]/30' : 'border-[#eee] text-[#999] hover:text-[#c5a059] hover:border-[#c5a059]/50'}`}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
        >
          {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
        </button>
        <h1 className={`text-3xl font-serif font-bold mb-2 tracking-tight transition-colors ${theme === 'dark' ? 'text-white' : 'text-black'}`}>Admin Portal.</h1>
        <p className={`text-[10px] uppercase tracking-[0.3em] mb-12 font-black italic transition-colors ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Secure Access Required</p>
        
        <div className="space-y-6 text-left">
          <form onSubmit={handleEmailLogin} className="space-y-4">
            <InputField 
              label="Admin Email" 
              type="email" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              theme={theme}
              required 
            />
            <InputField 
              label="Password" 
              type="password" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              theme={theme}
              required 
            />
            
            <button 
              type="submit" 
              disabled={loading}
              className={`w-full py-4 text-[10px] uppercase tracking-[0.3em] font-black transition-all transform active:scale-95 shadow-xl disabled:opacity-50 ${theme === 'dark' ? 'bg-[#c5a059] text-black hover:bg-white' : 'bg-[#c5a059] text-black hover:bg-black hover:text-white'}`}
            >
              {loading ? 'Processing...' : 'Authenticate'}
            </button>
          </form>

          <div className="relative flex items-center py-4">
            <div className={`flex-grow border-t ${theme === 'dark' ? 'border-[#111]' : 'border-[#eee]'}`}></div>
            <span className={`flex-shrink mx-4 text-[9px] uppercase tracking-widest font-black ${theme === 'dark' ? 'text-[#333]' : 'text-[#bbb]'}`}>OR</span>
            <div className={`flex-grow border-t ${theme === 'dark' ? 'border-[#111]' : 'border-[#eee]'}`}></div>
          </div>

          {error && (
            <div className={`p-4 border text-center ${theme === 'dark' ? 'bg-red-500/5 border-red-500/20' : 'bg-red-50 border-red-100'}`}>
              <p className="text-red-500 text-[10px] uppercase tracking-widest font-black">{error}</p>
            </div>
          )}

          <button 
            onClick={handleGoogleLogin} 
            disabled={loading}
            className={`w-full py-4 text-[10px] uppercase tracking-[0.3em] font-black transition-all transform active:scale-95 shadow-xl flex items-center justify-center gap-3 disabled:opacity-50 ${theme === 'dark' ? 'bg-white text-black hover:bg-[#c5a059]' : 'bg-black text-white hover:bg-[#c5a059] hover:text-black'}`}
          >
            <img src="https://www.google.com/favicon.ico" alt="Google" className="w-4 h-4" />
            Sign in with Google
          </button>
        </div>
        
        <div className={`mt-12 pt-8 border-t ${theme === 'dark' ? 'border-[#111]' : 'border-[#eee]'}`}>
          <p className={`text-[9px] uppercase tracking-[0.4em] font-black transition-colors ${theme === 'dark' ? 'text-[#222]' : 'text-[#ddd]'}`}>Protected by Industry Standard Encryption</p>
        </div>
      </div>
    </div>
  )
}
