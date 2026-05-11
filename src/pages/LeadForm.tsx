import React, { useState, useEffect } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Sun, Moon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { InputField, TextAreaField, MultiSelect, SelectField, FileUploadField, PhoneField } from '../components/FormFields';
import { Logo } from '../components/Logo';
import { db } from '../lib/firebase';
import { collection, addDoc, serverTimestamp, doc, getDocFromCache } from 'firebase/firestore';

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
      userId: null, // LeadForm is public
      email: null,
      emailVerified: null,
      isAnonymous: null,
      tenantId: null,
      providerInfo: []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export default function LeadForm() {
  const navigate = useNavigate();
  const initialFormData = {
      fullName: '', businessName: '', email: '', phoneNumber: '', countryCode: '+1', preferredContactMethod: '',
      whatDoesBusinessDo: '', describeProducts: '', targetAudience: '', uniqueAboutBusiness: '',
      projectPurpose: [], visitorActions: [], projectFeatures: [],
      hasLogo: '', logoFile: '', logoFileName: '', stylePreferences: [], ownDomain: '', contentNeeds: '',
      budget: '', launchDate: '', projectReadiness: '', agreeDeposit: false
  };

  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<any>(initialFormData);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('userTheme') as 'dark' | 'light') || 'dark';
  });

  useEffect(() => {
    localStorage.setItem('userTheme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');

  const resetForm = () => {
    if (window.confirm("Are you sure you want to reset the form? All entered data will be lost.")) {
      setFormData(initialFormData);
      setStep(1);
      setTouched({});
      localStorage.removeItem('leadFormData');
      localStorage.removeItem('leadFormStep');
    }
  };

  useEffect(() => {
    // Validate connection to Firestore
    const testConnection = async () => {
      try {
        await getDocFromCache(doc(db, 'test', 'connection'));
      } catch (error) {
        // Just a connectivity probe, failure is expected if cache is empty but we check for offline
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration or internet connection.");
        }
      }
    };
    testConnection();

    const savedData = localStorage.getItem('leadFormData');
    const savedStep = localStorage.getItem('leadFormStep');
    if (savedData) {
      try {
        setFormData(JSON.parse(savedData));
      } catch (e) {
        console.error('Error loading saved lead data', e);
      }
    }
    if (savedStep) {
      const stepNum = parseInt(savedStep, 10);
      if (!isNaN(stepNum)) setStep(stepNum);
    }
  }, []);

  useEffect(() => {
    if (!submitted) {
      try {
        localStorage.setItem('leadFormData', JSON.stringify(formData));
        localStorage.setItem('leadFormStep', step.toString());
        
        // Show subtle save indicator
        setShowSaveToast(true);
        const timer = setTimeout(() => setShowSaveToast(false), 2000);
        return () => clearTimeout(timer);
      } catch (e) {
        console.warn('LocalStorage quota exceeded, progress may not be saved.', e);
      }
    }
  }, [formData, step, submitted]);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showSaveToast, setShowSaveToast] = useState(false);

  const validateStep = (currentStep: number) => {
    switch (currentStep) {
      case 1:
        return formData.fullName.trim() !== '' && 
               /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email) && 
               formData.phoneNumber.trim() !== '' &&
               formData.preferredContactMethod !== '';
      case 2:
        return formData.whatDoesBusinessDo.trim() !== '' && 
               formData.describeProducts.trim() !== '';
      case 3:
        return formData.projectPurpose.length > 0;
      case 4:
        return formData.hasLogo !== '' && 
               formData.contentNeeds !== '' && 
               (formData.hasLogo === 'No, I need one' || formData.logoFile !== '');
      case 5:
        return formData.budget !== '' && 
               formData.projectReadiness !== '' && 
               formData.launchDate !== '' && 
               formData.agreeDeposit === true;
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep((prev) => Math.min(prev + 1, 5));
      setSubmitError(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setTouched(prev => {
        const newTouched = { ...prev };
        // Mark all fields in current step as touched to trigger error messages
        if (step === 1) ['fullName', 'email', 'phoneNumber', 'preferredContactMethod'].forEach(f => newTouched[f] = true);
        if (step === 2) ['whatDoesBusinessDo', 'describeProducts'].forEach(f => newTouched[f] = true);
        if (step === 3) newTouched['projectPurpose'] = true;
        if (step === 4) ['hasLogo', 'logoFile', 'contentNeeds'].forEach(f => newTouched[f] = true);
        if (step === 5) ['budget', 'projectReadiness', 'launchDate', 'agreeDeposit'].forEach(f => newTouched[f] = true);
        return newTouched;
      });
      setSubmitError("Please fill in all required fields correctly before moving to the next step.");
    }
  }
  const handleBack = () => {
    setStep((prev) => Math.max(prev - 1, 1));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setFormData(prev => ({...prev, [e.target.name]: e.target.value}));
  }

  const handleBlur = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setTouched(prev => ({ ...prev, [e.target.name]: true }));
  }

  const handleCheckboxChange = (value: string, field: string) => {
      setFormData(prev => {
          const currentValues = Array.isArray(prev[field]) ? prev[field] : [];
          return {
              ...prev,
              [field]: currentValues.includes(value) 
                  ? currentValues.filter((item: string) => item !== value) 
                  : [...currentValues, value]
          };
      });
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Final validation check
    if (!validateStep(step)) {
      setTouched(prev => ({ ...prev, budget: true, projectReadiness: true, launchDate: true, agreeDeposit: true }));
      setSubmitError("Please complete all required fields and agree to the terms below.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    
    console.log("Submitting formData to Firebase:", formData);
    const path = 'leads';
    try {
      await addDoc(collection(db, path), {
        ...formData,
        status: 'new',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      localStorage.removeItem('leadFormData');
      localStorage.removeItem('leadFormStep');
      setSubmitted(true);
    } catch (error: any) {
      console.error('Submission error:', error);
      setSubmitError(error.message || "An unexpected error occurred. Please try again.");
      
      // Mandatory JSON format for the system
      try {
        handleFirestoreError(error, OperationType.CREATE, path);
      } catch (jsonErr) {
        // We already set local state, but system might need this
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
    if (submitted) {
      const timer = setTimeout(() => {
        window.location.reload();
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [submitted]);

  if (submitted) {
    return (
        <div className={`min-h-screen flex items-center justify-center p-6 transition-colors duration-500 ${theme === 'dark' ? 'bg-[#000]' : 'bg-[#fafafa]'}`}>
            <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className={`p-12 text-center max-w-lg w-full border shadow-[0_30px_60px_rgba(0,0,0,0.5)] transition-colors ${theme === 'dark' ? 'bg-[#050505] border-[#111]' : 'bg-white border-[#eee]'}`}
            >
                <div className="flex justify-center mb-8">
                  <Logo theme={theme} showText={false} />
                </div>
                <div className="w-16 h-16 bg-[#c5a059]/10 rounded-full flex items-center justify-center mx-auto mb-6">
                  <CheckCircle2 className="w-8 h-8 text-[#c5a059]" />
                </div>
                <h2 className={`text-4xl font-serif font-bold mb-4 tracking-tight ${theme === 'dark' ? 'text-white' : 'text-black'}`}>Received.</h2>
                <p className={`font-medium leading-relaxed mb-8 ${theme === 'dark' ? 'text-[#888]' : 'text-[#666]'}`}>Thank you for your interest. We'll review your project details and reach out via your preferred contact method shortly.</p>
                
                <div className="flex flex-col items-center gap-6">
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="px-12 py-4 bg-[#c5a059] text-black text-[10px] uppercase font-bold tracking-[0.3em] hover:bg-white transition-all transform hover:scale-105 shadow-[0_10px_30px_rgba(197,160,89,0.3)]"
                  >
                    Return Home Now
                  </button>
                  <div className="flex flex-col items-center gap-2">
                    <p className="text-[#444] text-[9px] uppercase tracking-[0.3em]">
                      Automatic redirection
                    </p>
                    <div className="w-32 h-[1px] bg-[#111] relative overflow-hidden">
                      <motion.div 
                        initial={{ left: '-100%' }}
                        animate={{ left: '100%' }}
                        transition={{ duration: 5, ease: "linear" }}
                        className="absolute top-0 bottom-0 w-full bg-[#c5a059]"
                      />
                    </div>
                  </div>
                </div>
            </motion.div>
        </div>
    );
  }

  return (
    <div className={`min-h-screen transition-colors duration-500 font-sans flex flex-col md:flex-row relative selection:bg-[#c5a059] selection:text-black ${theme === 'dark' ? 'bg-[#000] text-[#e0e0e0]' : 'bg-[#fff] text-[#1a1a1a]'}`}>
      {/* Auto-save Toast */}
      <AnimatePresence>
        {showSaveToast && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`fixed bottom-10 left-10 z-50 flex items-center gap-3 border px-4 py-2 shadow-2xl ${theme === 'dark' ? 'bg-[#050505] border-[#111]' : 'bg-white border-[#eee]'}`}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-[#c5a059] animate-pulse" />
            <span className={`text-[10px] uppercase tracking-[0.2em] font-black ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Draft Synchronized</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Progress Bar */}
      <div className={`absolute top-0 left-0 w-full h-[2px] z-50 ${theme === 'dark' ? 'bg-[#111]' : 'bg-[#eee]'}`}>
        <motion.div 
          className="h-full bg-[#c5a059]"
          initial={{ width: '20%' }}
          animate={{ width: `${(step / 5) * 100}%` }}
          transition={{ duration: 0.5, ease: 'easeInOut' }}
        />
      </div>

      {/* Left Sidebar */}
      <div className={`w-full md:w-5/12 lg:w-4/12 p-8 md:p-12 lg:p-16 flex flex-col justify-center md:items-start md:justify-between border-b md:border-b-0 md:border-r transition-colors duration-500 md:h-screen md:sticky md:top-0 ${theme === 'dark' ? 'bg-[#050505] border-[#111]' : 'bg-[#fcfcfa] border-[#eee]'}`}>
        <div className="mb-4 md:mb-0 w-full">
          <div className="flex justify-between items-start mb-6 md:mb-12">
            <Logo theme={theme} className="scale-90 md:scale-100 origin-left" />
            <button 
              onClick={toggleTheme}
              className={`p-2 transition-all border rounded-md ${theme === 'dark' ? 'border-[#222] text-[#666] hover:text-[#c5a059] hover:border-[#c5a059]/30' : 'border-[#eee] text-[#999] hover:text-[#c5a059] hover:border-[#c5a059]/50'}`}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
          <p className={`text-xs md:text-sm font-medium leading-relaxed max-w-xs ${theme === 'dark' ? 'text-[#888]' : 'text-[#666]'}`}>Partnering with visionary brands to create digital experiences that define the future.</p>
          <div className="mt-4 md:mt-6 flex items-center gap-2">
            <div className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-green-500 animate-pulse"></div>
            <span className={`text-[8px] md:text-[9px] uppercase tracking-widest font-black ${theme === 'dark' ? 'text-[#444]' : 'text-[#bbb]'}`}>Progress automatically synchronized</span>
          </div>
        </div>
        
        <div className="hidden md:block w-full">
          <div className="flex items-center gap-6 mb-10">
            <div className={`h-[1px] flex-1 ${theme === 'dark' ? 'bg-[#222]' : 'bg-[#eee]'}`}></div>
            <span className="text-[#c5a059] font-mono text-sm tracking-widest">{String(step).padStart(2, '0')} / 05</span>
          </div>
          <div className="flex flex-col gap-4">
            {['Client Info', 'Business Overview', 'Scope & Features', 'Design & Tech', 'Project Terms'].map((label, i) => {
              const stepNum = i + 1;
              const isActive = step === stepNum;
              const isPast = step > stepNum;
              
              return (
                <div 
                  key={i} 
                  className={`relative pl-8 transition-all duration-500 group ${isActive ? 'translate-x-2' : ''}`}
                >
                  {/* Vertical connector */}
                  {i < 4 && (
                    <div className={`absolute left-[3.5px] top-4 bottom-[-16px] w-[1px] ${theme === 'dark' ? 'bg-[#111]' : 'bg-[#eee]'}`}>
                      {isPast && (
                        <motion.div 
                          initial={{ height: 0 }}
                          animate={{ height: '100%' }}
                          className="w-full bg-[#c5a059]/30"
                        />
                      )}
                    </div>
                  )}
                  
                  {/* Dot */}
                  <div className={`absolute left-0 top-1.5 w-2 h-2 rounded-full border transition-all duration-500
                    ${isActive ? 'bg-[#c5a059] border-[#c5a059] scale-125' : isPast ? 'bg-[#c5a059]/40 border-[#c5a059]/40' : (theme === 'dark' ? 'bg-transparent border-[#222]' : 'bg-transparent border-[#eee]')}`} 
                  />
                  
                  <button
                    type="button"
                    disabled={!isPast && !isActive}
                    onClick={() => isPast && setStep(stepNum)}
                    className={`block text-[10px] uppercase tracking-[0.2em] font-black text-left transition-all duration-500
                      ${isActive ? (theme === 'dark' ? 'text-[#e0e0e0]' : 'text-black') : isPast ? (theme === 'dark' ? 'text-[#666] hover:text-[#c5a059]' : 'text-[#999] hover:text-[#c5a059]') : (theme === 'dark' ? 'text-[#333]' : 'text-[#ddd]')}`}
                  >
                    {label}
                  </button>
                  {isActive && (
                    <motion.p 
                      initial={{ opacity: 0, x: -5 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="text-[8px] text-[#c5a059] uppercase tracking-widest mt-1 font-bold italic"
                    >
                      Currently Active
                    </motion.p>
                  )}
                </div>
              );
            })}
          </div>
          
          <div className={`mt-20 pt-10 border-t ${theme === 'dark' ? 'border-[#111]' : 'border-[#eee]'}`}>
             <p className={`text-[9px] uppercase tracking-[0.2em] font-black mb-1 ${theme === 'dark' ? 'text-[#333]' : 'text-[#bbb]'}`}>Estimated Time</p>
             <p className={`text-[11px] font-medium italic ${theme === 'dark' ? 'text-[#555]' : 'text-[#999]'}`}>~3 minutes to complete</p>
          </div>
        </div>
      </div>

      {/* Right Form Area */}
      <div className={`w-full md:w-7/12 lg:w-8/12 p-6 sm:p-12 md:p-16 lg:p-24 xl:px-32 flex-1 relative transition-colors duration-500 ${theme === 'dark' ? 'bg-[#000]' : 'bg-[#fff]'}`}>
        <div className="max-w-xl mx-auto w-full">
          {/* Mobile Step Indicator */}
          <div className="md:hidden flex items-center justify-between mb-12">
              <span className="text-[#c5a059] font-mono text-xs tracking-widest">STEP {String(step).padStart(2, '0')} OF 05</span>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map(i => (
                   <div key={i} className={`h-0.5 w-6 transition-colors duration-500 ${step === i ? 'bg-[#c5a059]' : (theme === 'dark' ? 'bg-[#222]' : 'bg-[#eee]')}`}></div>
                ))}
              </div>
          </div>

          <form onSubmit={handleSubmit}>
            {submitError && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="mb-8 p-4 bg-red-500/10 border border-red-500/20 text-red-500 text-[10px] uppercase tracking-widest font-black text-center"
              >
                {submitError}
              </motion.div>
            )}
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.3, ease: 'easeInOut' }}
              >
                {step === 1 && (
                  <div>
                    <h2 className={`text-xl font-serif font-bold mb-10 tracking-wide ${theme === 'dark' ? 'text-white' : 'text-black'}`}>01. Client Information</h2>
                    <InputField label="Full Name" name="fullName" value={formData.fullName} onChange={handleChange} onBlur={handleBlur} theme={theme} errorMessage={touched.fullName && !formData.fullName.trim() ? "Full name is required" : ""} required />
                    <InputField label="Business Name" name="businessName" value={formData.businessName} onChange={handleChange} onBlur={handleBlur} theme={theme} />
                    <InputField label="Email Address" name="email" value={formData.email} onChange={handleChange} onBlur={handleBlur} theme={theme} errorMessage={touched.email ? (!formData.email.trim() ? "Email is required" : (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email) ? "Please enter a valid email address" : "")) : ""} type="email" required />
                    <PhoneField 
                      label="Phone Number" 
                      name="phoneNumber" 
                      value={formData.phoneNumber} 
                      onChange={handleChange} 
                      onBlur={handleBlur} 
                      theme={theme}
                      errorMessage={touched.phoneNumber ? (!formData.phoneNumber.trim() ? "Phone number is required" : (!/^\?*[0-9\-\s()]{7,20}$/.test(formData.phoneNumber) ? "Please enter a valid phone number" : "")) : ""}
                      countryCode={formData.countryCode}
                      onCountryCodeChange={(code) => setFormData((prev: any) => ({ ...prev, countryCode: code }))}
                    />
                    <SelectField
                      label="Preferred Contact Method"
                      name="preferredContactMethod"
                      value={formData.preferredContactMethod}
                      options={['Email', 'WhatsApp', 'Phone Call']}
                      theme={theme}
                      onChange={(val) => setFormData((prev: any) => ({ ...prev, preferredContactMethod: val }))}
                      onBlur={() => setTouched((prev: any) => ({ ...prev, preferredContactMethod: true }))}
                      errorMessage={touched.preferredContactMethod && !formData.preferredContactMethod ? "Please select a preferred contact method" : ""}
                      placeholder="Select preferred contact method"
                    />
                  </div>
                )}
                
                {step === 2 && (
                  <div>
                      <h2 className={`text-xl font-serif font-bold mb-10 tracking-wide ${theme === 'dark' ? 'text-white' : 'text-black'}`}>02. Business Overview</h2>
                      <TextAreaField label="What does your business do?" name="whatDoesBusinessDo" value={formData.whatDoesBusinessDo} onChange={handleChange} onBlur={handleBlur} theme={theme} errorMessage={touched.whatDoesBusinessDo && !formData.whatDoesBusinessDo.trim() ? "This field is required" : ""} maxLength={500} />
                      <TextAreaField label="Describe your products/services" name="describeProducts" value={formData.describeProducts} onChange={handleChange} onBlur={handleBlur} theme={theme} errorMessage={touched.describeProducts && !formData.describeProducts.trim() ? "This field is required" : ""} maxLength={500} />
                      <TextAreaField label="Who is your target audience?" name="targetAudience" value={formData.targetAudience} onChange={handleChange} onBlur={handleBlur} theme={theme} maxLength={300} />
                      <TextAreaField label="What makes your business unique?" name="uniqueAboutBusiness" value={formData.uniqueAboutBusiness} onChange={handleChange} onBlur={handleBlur} theme={theme} maxLength={300} />
                  </div>
                )}

                {step === 3 && (
                  <div>
                    <h2 className={`text-xl font-serif font-bold mb-10 tracking-wide ${theme === 'dark' ? 'text-white' : 'text-black'}`}>03. Scope & Features</h2>
                    
                    <div className="mb-10">
                      <label className={`block text-[10px] font-black uppercase tracking-[0.2em] mb-6 transition-colors ${touched.projectPurpose && formData.projectPurpose.length === 0 ? 'text-red-500' : (theme === 'dark' ? 'text-[#666]' : 'text-[#999]')}`}>Main Purpose of the Website</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {['Business Website', 'E-commerce Store', 'Portfolio', 'Booking Website'].map(p => {
                          const selected = formData.projectPurpose.includes(p);
                          return (
                            <div 
                              key={p} 
                              onClick={() => handleCheckboxChange(p, 'projectPurpose')}
                              className={`p-5 border cursor-pointer transition-all duration-300 flex items-start justify-between group
                                ${selected ? 'border-[#c5a059] bg-[#c5a059]/5' : (theme === 'dark' ? 'border-[#222] hover:border-[#444] bg-transparent' : 'border-[#eee] hover:border-[#ddd] bg-transparent')}`}
                            >
                              <span className={`text-sm font-bold ${selected ? 'text-[#c5a059]' : (theme === 'dark' ? 'text-[#a0a0a0] group-hover:text-white' : 'text-[#666] group-hover:text-black')}`}>{p}</span>
                              <div className={`w-4 h-4 mt-0.5 border flex items-center justify-center transition-colors ${selected ? 'border-[#c5a059] bg-[#c5a059]' : (theme === 'dark' ? 'border-[#444]' : 'border-[#ddd]')}`}>
                                {selected && <CheckCircle2 size={12} className="text-black" />}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {touched.projectPurpose && formData.projectPurpose.length === 0 && (
                        <motion.p 
                          initial={{ opacity: 0, y: -5 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="text-red-500 text-[10px] mt-2 font-light tracking-wide"
                        >
                          Please select at least one purpose
                        </motion.p>
                      )}
                    </div>

                    <MultiSelect
                      label="Required Features"
                      options={['Contact Form', 'Online Payments', 'Shopping Cart', 'Product Uploads', 'Booking System', 'WhatsApp Chat', 'User Login', 'Blog Section', 'Testimonials', 'Gallery', 'SEO Setup', 'Admin Dashboard']}
                      selected={formData.projectFeatures}
                      theme={theme}
                      onChange={(selected) => setFormData((prev: any) => ({ ...prev, projectFeatures: selected }))}
                    />
                  </div>
                )}

                {step === 4 && (
                  <div>
                    <h2 className={`text-xl font-serif font-bold mb-10 tracking-wide ${theme === 'dark' ? 'text-white' : 'text-black'}`}>04. Design & Technicals</h2>
                    <SelectField
                      label="Do you already have a logo?"
                      name="hasLogo"
                      value={formData.hasLogo}
                      theme={theme}
                      options={['Yes, I have one', 'No, I need one', 'I have one, but need a redesign']}
                      onChange={(val) => setFormData((prev: any) => ({ ...prev, hasLogo: val }))}
                      onBlur={() => setTouched((prev: any) => ({ ...prev, hasLogo: true }))}
                      errorMessage={touched.hasLogo && !formData.hasLogo ? "Please select an option" : ""}
                      placeholder="Select an option"
                    />
                    
                    {(formData.hasLogo === 'Yes, I have one' || formData.hasLogo === 'I have one, but need a redesign') && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                      >
                        <FileUploadField
                          label="Upload your logo"
                          value={formData.logoFile}
                          fileName={formData.logoFileName}
                          theme={theme}
                          onChange={(base64, name) => {
                            setFormData((prev: any) => ({ ...prev, logoFile: base64, logoFileName: name }));
                            setTouched((prev: any) => ({ ...prev, logoFile: true }));
                          }}
                          errorMessage={touched.logoFile && !formData.logoFile ? "Please upload your logo" : ""}
                        />
                      </motion.div>
                    )}

                    <MultiSelect
                      label="Preferred colors & style"
                      options={['Modern', 'Minimal', 'Luxury', 'Bold', 'Corporate', 'Creative', 'Dark Theme', 'Light Theme', 'Typography preferences', 'Color palette ideas', 'Layout examples']}
                      selected={formData.stylePreferences}
                      theme={theme}
                      onChange={(selected) => setFormData((prev: any) => ({ ...prev, stylePreferences: selected }))}
                    />
                    <SelectField
                      label="Content needs?"
                      name="contentNeeds"
                      value={formData.contentNeeds}
                      theme={theme}
                      options={['I will provide all content', 'I need help with copywriting/images']}
                      onChange={(val) => setFormData((prev: any) => ({ ...prev, contentNeeds: val }))}
                      onBlur={() => setTouched((prev: any) => ({ ...prev, contentNeeds: true }))}
                      errorMessage={touched.contentNeeds && !formData.contentNeeds ? "Please select your content needs" : ""}
                      placeholder="Select an option"
                    />
                  </div>
                )}

                {step === 5 && (
                  <div>
                    <h2 className={`text-xl font-serif font-bold mb-10 tracking-wide ${theme === 'dark' ? 'text-white' : 'text-black'}`}>05. Budget & Agreement</h2>
                    <SelectField
                      label="Estimated Budget"
                      name="budget"
                      value={formData.budget}
                      theme={theme}
                      options={['₦100k – ₦300k', '₦300k – ₦700k', '₦700k – ₦1.5M', '₦1.5M+', 'Flexible']}
                      onChange={(val) => {
                        setFormData((prev: any) => ({ ...prev, budget: val }));
                      }}
                      onBlur={() => setTouched((prev: any) => ({ ...prev, budget: true }))}
                      errorMessage={touched.budget && !formData.budget ? 'Budget is required' : ''}
                      placeholder="Select a budget range..."
                    />
                    
                    <SelectField
                      label="Project Readiness"
                      name="projectReadiness"
                      value={formData.projectReadiness}
                      theme={theme}
                      options={['Ready to start immediately', 'Planning for the future', 'Just scouting prices']}
                      onChange={(val) => {
                        setFormData((prev: any) => ({ ...prev, projectReadiness: val }));
                      }}
                      onBlur={() => setTouched((prev: any) => ({ ...prev, projectReadiness: true }))}
                      errorMessage={touched.projectReadiness && !formData.projectReadiness ? 'Please indicate your project readiness.' : ''}
                      placeholder="Select project readiness..."
                    />
                    
                    <InputField type="date" label="Desired launch date" name="launchDate" value={formData.launchDate} onChange={handleChange} onBlur={handleBlur} theme={theme} errorMessage={touched.launchDate && !formData.launchDate ? 'Desired launch date is required' : ''} />

                    <div 
                      className={`mt-10 p-6 border cursor-pointer transition-all duration-300 flex items-start gap-4 group 
                        ${formData.agreeDeposit ? 'border-[#c5a059] bg-[#c5a059]/5' : (touched.agreeDeposit && !formData.agreeDeposit) ? 'border-red-500 bg-transparent' : (theme === 'dark' ? 'border-[#222] hover:border-[#444] bg-transparent' : 'border-[#eee] hover:border-[#ddd] bg-transparent')}`}
                      onClick={() => {
                        setFormData((prev: any) => ({ ...prev, agreeDeposit: !prev.agreeDeposit }));
                        setTouched((prev: any) => ({ ...prev, agreeDeposit: true }));
                      }}
                    >
                        <div className={`w-5 h-5 mt-0.5 border flex-shrink-0 flex items-center justify-center transition-colors 
                          ${formData.agreeDeposit ? 'border-[#c5a059] bg-[#c5a059]' : (touched.agreeDeposit && !formData.agreeDeposit) ? 'border-red-500' : (theme === 'dark' ? 'border-[#555]' : 'border-[#ddd]')}`}>
                          {formData.agreeDeposit && <CheckCircle2 size={12} className="text-black" />}
                        </div>
                        <div>
                          <p className={`text-sm font-light leading-relaxed ${formData.agreeDeposit ? 'text-[#c5a059]' : (touched.agreeDeposit && !formData.agreeDeposit) ? 'text-red-500' : (theme === 'dark' ? 'text-[#a0a0a0] group-hover:text-white' : 'text-[#666] group-hover:text-black')}`}>
                            I understand that projects require an upfront deposit before development begins.
                          </p>
                        </div>
                    </div>
                    {touched.agreeDeposit && !formData.agreeDeposit && (
                      <motion.p 
                        initial={{ opacity: 0, y: -5 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-red-500 text-[10px] mt-2 font-light tracking-wide"
                      >
                        You must agree to the deposit terms to proceed.
                      </motion.p>
                    )}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="mt-20 flex flex-col sm:flex-row items-center justify-between gap-8 sm:gap-0">
              <div className="flex items-center gap-10">
                <button 
                  type="button" 
                  onClick={handleBack} 
                  className={`text-[10px] uppercase tracking-[0.2em] transition-all flex items-center gap-3 py-3 group ${step === 1 ? 'opacity-0 pointer-events-none' : ''} ${theme === 'dark' ? 'text-[#444] hover:text-[#c5a059]' : 'text-[#bbb] hover:text-[#c5a059]'}`}
                >
                  <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" /> Back
                </button>

                <button 
                  type="button" 
                  onClick={resetForm}
                  className={`text-[10px] uppercase tracking-[0.2em] transition-all py-3 border-b border-transparent hover:border-red-500/30 ${theme === 'dark' ? 'text-[#444] hover:text-red-500' : 'text-[#bbb] hover:text-red-500'}`}
                >
                  Restart Inquiry
                </button>
              </div>
              
              {step < 5 ? (
                <button 
                  type="button" 
                  onClick={handleNext} 
                  className={`w-full sm:w-auto px-10 py-5 text-[10px] uppercase tracking-[0.3em] font-black transition-all flex items-center justify-center gap-4 shadow-xl hover:shadow-[0_10px_30px_rgba(197,160,89,0.3)] group ${theme === 'dark' ? 'bg-white text-black hover:bg-[#c5a059]' : 'bg-black text-white hover:bg-[#c5a059]'}`}
                >
                  Next Step <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </button>
              ) : (
                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  className={`w-full sm:w-auto px-10 py-5 text-[10px] uppercase tracking-[0.3em] font-black disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-4 shadow-xl group ${theme === 'dark' ? 'bg-[#c5a059] text-black hover:bg-white disabled:hover:bg-[#c5a059]' : 'bg-[#c5a059] text-black hover:bg-black hover:text-white disabled:hover:bg-[#c5a059]'}`}
                >
                  {isSubmitting ? 'Processing...' : 'Secure My Inquiry'} <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
