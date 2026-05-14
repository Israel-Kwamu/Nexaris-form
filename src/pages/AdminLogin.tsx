import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../lib/firebase';
import { signInWithEmailAndPassword, User, sendEmailVerification } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';                
import { InputField } from '../components/FormFields';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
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
  const { theme, toggleTheme } = useTheme();
  const [isRestricted, setIsRestricted] = useState(false);
  const [restrictedUser, setRestrictedUser] = useState<{ email: string | null, uid: string } | null>(null);
  const navigate = useNavigate();



  const handleBackToLogin = async () => {
    await auth.signOut();
    setIsRestricted(false);
    setRestrictedUser(null);
    setError('');
  };

  const verifyAdminAndNavigate = async (user: User) => {
    const isSuperAdmin = user.email === 'kwamuisrael@gmail.com' || user.uid === 'zHm5D5UXpEfGSYWm8F1MtSiNm0t2';
    
    if (isSuperAdmin) {
      // For Super Admin, we just navigate. 
      // We can optionally try to bootstrap their record silently.
      const adminRef = doc(db, 'admins', user.email || '');
      try {
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists()) {
          await setDoc(adminRef, {
            email: user.email,
            role: 'owner',
            createdAt: serverTimestamp(),
            lastLogin: serverTimestamp()
          });
        }
      } catch (e) {
        console.warn("Silent bootstrap failed (expected if rules just updated), but proceeding as super admin.");
      }
      navigate('/admin');
      return;
    }

    // Regular admin check
    const adminRef = doc(db, 'admins', user.email || '');
    let adminSnap;
    try {
      adminSnap = await getDoc(adminRef);
    } catch (e) {
      handleFirestoreError(e, OperationType.GET, `admins/${user.email}`);
      return;
    }

    if (adminSnap.exists()) {
      if (!user.emailVerified) {
        try {
          await sendEmailVerification(user);
          await auth.signOut();
          setError('Verification email sent! Please verify your email before accessing the dashboard.');
        } catch (e) {
          console.error("Failed to send verification email", e);
          setError('Please verify your email address before logging in.');
          await auth.signOut();
        }
        return;
      }
      navigate('/admin');
    } else {
      setRestrictedUser({ email: user.email, uid: user.uid });
      setIsRestricted(true);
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

  if (isRestricted) {
    return (
    <div className={`min-h-screen flex flex-col items-center justify-center transition-colors duration-500 p-4 sm:p-6 lg:p-12 ${theme === 'dark' ? 'bg-[#000]' : 'bg-[#fafafa]'}`}>
      <div className={`relative p-8 md:p-12 border w-full max-w-sm transition-colors shadow-[0_30px_60px_rgba(0,0,0,0.5)] ${theme === 'dark' ? 'bg-[#050505] border-[#111]' : 'bg-white border-[#eee]'}`}>
        <div className="flex justify-center mb-10">
          <Logo theme={theme} />
        </div>
        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-500/10 border border-red-500/20 mb-6">
            <span className="text-red-500 text-2xl font-black">!</span>
          </div>
          <h1 className={`text-2xl font-serif font-bold mb-2 tracking-tight transition-colors ${theme === 'dark' ? 'text-white' : 'text-black'}`}>Access Restricted.</h1>
          <p className={`text-[10px] uppercase tracking-[0.2em] font-black italic transition-colors ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Unauthorized Identifier Detected</p>
        </div>

        <div className={`p-5 sm:p-6 border mb-8 space-y-4 ${theme === 'dark' ? 'bg-[#0a0a0a] border-[#111]' : 'bg-[#fcfcfc] border-[#eee]'}`}>
          <div>
            <p className={`text-[8px] uppercase tracking-widest font-black mb-1 ${theme === 'dark' ? 'text-[#333]' : 'text-[#bbb]'}`}>Email Address</p>
            <p className={`text-[11px] font-mono font-bold break-all ${theme === 'dark' ? 'text-white' : 'text-black'}`}>{restrictedUser?.email || 'N/A'}</p>
          </div>
          <div>
            <p className={`text-[8px] uppercase tracking-widest font-black mb-1 ${theme === 'dark' ? 'text-[#333]' : 'text-[#bbb]'}`}>Unique ID (UID)</p>
            <p className={`text-[11px] font-mono font-bold break-all ${theme === 'dark' ? 'text-white' : 'text-black'}`}>{restrictedUser?.uid}</p>
          </div>
        </div>

        <p className={`text-[10px] leading-relaxed mb-8 text-center ${theme === 'dark' ? 'text-[#666]' : 'text-[#999]'}`}>
          Your account is not authorized to access this terminal. 
          Please provide the identifier above to a system administrator to request access.
        </p>

        <button 
          onClick={handleBackToLogin}
          className={`w-full py-4 text-[10px] uppercase tracking-[0.3em] font-black transition-all transform active:scale-95 shadow-xl ${theme === 'dark' ? 'bg-white text-black hover:bg-[#c5a059]' : 'bg-black text-white hover:bg-[#c5a059] hover:text-black'}`}
        >
          Back to Login
        </button>
      </div>
    </div>
    );
  }

  return (
    <div className={`min-h-screen flex flex-col items-center justify-center transition-colors duration-500 p-4 sm:p-6 lg:p-12 ${theme === 'dark' ? 'bg-[#000]' : 'bg-[#fafafa]'}`}>
      <div className={`relative p-8 md:p-12 border w-full max-w-sm transition-colors shadow-[0_30px_60px_rgba(0,0,0,0.5)] ${theme === 'dark' ? 'bg-[#050505] border-[#111]' : 'bg-white border-[#eee]'}`}>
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
        <div className="text-center mb-12">
          <h1 className={`text-3xl font-serif font-bold mb-2 tracking-tight transition-colors ${theme === 'dark' ? 'text-white' : 'text-black'}`}>Admin Portal.</h1>
          <p className={`text-[10px] uppercase tracking-[0.3em] font-black italic transition-colors ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Secure Access Required</p>
        </div>
        
        <div className="space-y-6">
          <form onSubmit={handleEmailLogin} className="space-y-6">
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

          {error && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-4 border text-center ${theme === 'dark' ? 'bg-red-500/5 border-red-500/20' : 'bg-red-50 border-red-100'}`}
            >
              <p className="text-red-500 text-[10px] uppercase tracking-widest font-black">{error}</p>
            </motion.div>
          )}
        </div>
        
        <div className={`mt-12 pt-8 border-t text-center ${theme === 'dark' ? 'border-[#111]' : 'border-[#eee]'}`}>
          <p className={`text-[9px] uppercase tracking-[0.4em] font-black transition-colors ${theme === 'dark' ? 'text-[#222]' : 'text-[#ddd]'}`}>Protected by Industry Standard Encryption</p>
        </div>
      </div>
    </div>
  )
}
