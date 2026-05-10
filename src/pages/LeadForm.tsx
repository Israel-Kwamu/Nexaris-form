import React, { useState, useEffect } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { InputField, TextAreaField, MultiSelect, SelectField, FileUploadField, PhoneField } from '../components/FormFields';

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
      } catch (e) {
        // Silently fail if localStorage quota exceeded, but don't crash
        console.warn('LocalStorage quota exceeded, progress may not be saved.', e);
      }
    }
  }, [formData, step, submitted]);

  const handleNext = () => {
    let isValid = true;
    const newTouched = { ...touched };

    if (step === 1) {
      if (!formData.fullName.trim()) {
        newTouched.fullName = true;
        isValid = false;
      }
      if (!formData.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
        newTouched.email = true;
        isValid = false;
      }
      if (!formData.phoneNumber.trim() || !/^\?*[0-9\-\s()]{7,20}$/.test(formData.phoneNumber)) {
        // allowing digits, hyphens, spaces, parens, optional leading + (via PhoneField country code but user might type it)
        newTouched.phoneNumber = true;
        isValid = false;
      }
      if (!formData.preferredContactMethod) {
        newTouched.preferredContactMethod = true;
        isValid = false;
      }
    }
    
    if (step === 2) {
      if (!formData.whatDoesBusinessDo.trim()) {
        newTouched.whatDoesBusinessDo = true;
        isValid = false;
      }
      if (!formData.describeProducts.trim()) {
        newTouched.describeProducts = true;
        isValid = false;
      }
    }

    if (step === 3) {
      if (formData.projectPurpose.length === 0) {
        newTouched.projectPurpose = true;
        isValid = false;
      }
    }

    if (step === 4) {
      if (!formData.hasLogo) {
        newTouched.hasLogo = true;
        isValid = false;
      } else if ((formData.hasLogo === 'Yes, I have one' || formData.hasLogo === 'I have one, but need a redesign') && !formData.logoFile) {
        newTouched.logoFile = true;
        isValid = false;
      }
      if (!formData.contentNeeds) {
        newTouched.contentNeeds = true;
        isValid = false;
      }
    }

    if (!isValid) {
      setTouched(newTouched);
      return;
    }

    setSubmitError(null);
    setStep((prev) => Math.min(prev + 1, 5));
  }
  const handleBack = () => {
    setSubmitError(null);
    setStep((prev) => Math.max(prev - 1, 1));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setFormData(prev => ({...prev, [e.target.name]: e.target.value}));
  }

  const handleBlur = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setTouched(prev => ({ ...prev, [e.target.name]: true }));
  }

  const handleCheckboxChange = (value: string, field: string) => {
      setFormData(prev => ({
          ...prev,
          [field]: prev[field].includes(value) ? prev[field].filter((item: string) => item !== value) : [...prev[field], value]
      }));
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let isValid = true;
    const newTouched = { ...touched };

    if (!formData.budget) {
      newTouched.budget = true;
      isValid = false;
    }
    if (!formData.projectReadiness) {
      newTouched.projectReadiness = true;
      isValid = false;
    }
    if (!formData.launchDate) {
      newTouched.launchDate = true;
      isValid = false;
    }
    if (!formData.agreeDeposit) {
      newTouched.agreeDeposit = true;
      isValid = false;
    }

    if (!isValid) {
      setTouched(newTouched);
      return;
    }

    setIsSubmitting(true);
    console.log("Submitting formData:", formData);
    try {
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
         let errorText = 'Unknown error';
         try {
           const errRes = await response.json();
           errorText = errRes.error || JSON.stringify(errRes);
         } catch(e) {
           errorText = response.statusText;
         }
         throw new Error(`Failed to submit inquiry: ${response.status} ${errorText}`);
      }

      localStorage.removeItem('leadFormData');
      localStorage.removeItem('leadFormStep');
      setSubmitted(true);
    } catch (error: any) {
      console.error('Submission Error:', error);
      // We still want to give the user a sense of "it's being handled" but maybe show a retry button or error text
      setIsSubmitting(false);
      // We will set a temporary error state to show to the user
      setSubmitError(error.message || 'Connection lost. Please try again.');
    } finally {
      // setIsSubmitting(false); // Move this to catch/try specifically if needed
    }
  }

  const [submitError, setSubmitError] = useState<string | null>(null);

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
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#000]">
            <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-[#050505] p-12 text-center max-w-lg w-full border border-[#111] shadow-[0_30px_60px_rgba(0,0,0,1)]"
            >
                <div className="w-20 h-20 bg-[#c5a059]/10 rounded-full flex items-center justify-center mx-auto mb-8">
                  <CheckCircle2 className="w-10 h-10 text-[#c5a059]" />
                </div>
                <h2 className="text-4xl font-serif text-white mb-4 tracking-tight">Received.</h2>
                <p className="text-[#888] font-light leading-relaxed mb-8">Thank you for your interest. We'll review your project details and reach out via your preferred contact method shortly.</p>
                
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
    <div className="min-h-screen bg-[#000] text-[#e0e0e0] font-sans flex flex-col md:flex-row relative selection:bg-[#c5a059] selection:text-black">
      {/* Global Progress Bar */}
      <div className="absolute top-0 left-0 w-full h-[2px] bg-[#111] z-50">
        <motion.div 
          className="h-full bg-[#c5a059]"
          initial={{ width: '20%' }}
          animate={{ width: `${(step / 5) * 100}%` }}
          transition={{ duration: 0.5, ease: 'easeInOut' }}
        />
      </div>

      {/* Left Sidebar */}
      <div className="w-full md:w-5/12 lg:w-4/12 bg-[#050505] p-10 md:p-12 lg:p-16 flex flex-col justify-center md:justify-between border-b md:border-b-0 md:border-r border-[#111] md:h-screen md:sticky md:top-0">
        <div className="mb-8 md:mb-0">
          <h1 className="text-4xl md:text-5xl font-serif text-white mb-6 tracking-tight leading-tight">Project<br/>Inquiry.</h1>
          <p className="text-sm text-[#888] font-light leading-relaxed max-w-xs">We partner with visionary brands to create digital experiences that leave a lasting impression.</p>
        </div>
        
        <div className="hidden md:block">
          <div className="flex items-center gap-6 mb-10">
            <div className="h-[1px] bg-[#222] flex-1"></div>
            <span className="text-[#c5a059] font-mono text-sm tracking-widest">{String(step).padStart(2, '0')} / 05</span>
          </div>
          <div className="flex flex-col gap-5 border-l border-[#222] ml-1">
            {['Client Info', 'Business Overview', 'Scope & Features', 'Design & Tech', 'Budget & Timeline'].map((s, i) => (
              <div key={i} className={`text-[10px] uppercase tracking-[0.2em] transition-all duration-500 flex items-center ${step === i + 1 ? 'text-[#e0e0e0]' : 'text-[#444]'}`}>
                 <div className={`w-8 h-[1px] mr-4 transition-all duration-500 ${step === i + 1 ? 'bg-[#c5a059]' : 'bg-transparent'}`}></div>
                 {s}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Form Area */}
      <div className="w-full md:w-7/12 lg:w-8/12 p-8 md:p-16 lg:p-24 xl:px-32 flex-1 relative bg-[#000]">
        <div className="max-w-xl mx-auto w-full">
          {/* Mobile Step Indicator */}
          <div className="md:hidden flex items-center justify-between mb-12">
              <span className="text-[#c5a059] font-mono text-xs tracking-widest">STEP {String(step).padStart(2, '0')} OF 05</span>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map(i => (
                   <div key={i} className={`h-0.5 w-6 transition-colors duration-500 ${step === i ? 'bg-[#c5a059]' : 'bg-[#222]'}`}></div>
                ))}
              </div>
          </div>

          <form onSubmit={handleSubmit}>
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
                    <h2 className="text-xl font-serif text-white mb-10 tracking-wide">01. Client Information</h2>
                    <InputField label="Full Name" name="fullName" value={formData.fullName} onChange={handleChange} onBlur={handleBlur} errorMessage={touched.fullName && !formData.fullName.trim() ? "Full name is required" : ""} required />
                    <InputField label="Business Name" name="businessName" value={formData.businessName} onChange={handleChange} onBlur={handleBlur} />
                    <InputField label="Email Address" name="email" value={formData.email} onChange={handleChange} onBlur={handleBlur} errorMessage={touched.email ? (!formData.email.trim() ? "Email is required" : (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email) ? "Please enter a valid email address" : "")) : ""} type="email" required />
                    <PhoneField 
                      label="Phone Number" 
                      name="phoneNumber" 
                      value={formData.phoneNumber} 
                      onChange={handleChange} 
                      onBlur={handleBlur} 
                      errorMessage={touched.phoneNumber ? (!formData.phoneNumber.trim() ? "Phone number is required" : (!/^\?*[0-9\-\s()]{7,20}$/.test(formData.phoneNumber) ? "Please enter a valid phone number" : "")) : ""}
                      countryCode={formData.countryCode}
                      onCountryCodeChange={(code) => setFormData((prev: any) => ({ ...prev, countryCode: code }))}
                    />
                    <SelectField
                      label="Preferred Contact Method"
                      name="preferredContactMethod"
                      value={formData.preferredContactMethod}
                      options={['Email', 'WhatsApp', 'Phone Call']}
                      onChange={(val) => setFormData((prev: any) => ({ ...prev, preferredContactMethod: val }))}
                      onBlur={() => setTouched((prev: any) => ({ ...prev, preferredContactMethod: true }))}
                      errorMessage={touched.preferredContactMethod && !formData.preferredContactMethod ? "Please select a preferred contact method" : ""}
                      placeholder="Select preferred contact method"
                    />
                  </div>
                )}
                
                {step === 2 && (
                  <div>
                      <h2 className="text-xl font-serif text-white mb-10 tracking-wide">02. Business Overview</h2>
                      <TextAreaField label="What does your business do?" name="whatDoesBusinessDo" value={formData.whatDoesBusinessDo} onChange={handleChange} onBlur={handleBlur} errorMessage={touched.whatDoesBusinessDo && !formData.whatDoesBusinessDo.trim() ? "This field is required" : ""} />
                      <TextAreaField label="Describe your products/services" name="describeProducts" value={formData.describeProducts} onChange={handleChange} onBlur={handleBlur} errorMessage={touched.describeProducts && !formData.describeProducts.trim() ? "This field is required" : ""} />
                      <TextAreaField label="Who is your target audience?" name="targetAudience" value={formData.targetAudience} onChange={handleChange} onBlur={handleBlur} />
                      <TextAreaField label="What makes your business unique?" name="uniqueAboutBusiness" value={formData.uniqueAboutBusiness} onChange={handleChange} onBlur={handleBlur} />
                  </div>
                )}

                {step === 3 && (
                  <div>
                    <h2 className="text-xl font-serif text-white mb-10 tracking-wide">03. Scope & Features</h2>
                    
                    <div className="mb-10">
                      <label className={`block text-[10px] font-bold uppercase tracking-[0.2em] mb-6 transition-colors ${touched.projectPurpose && formData.projectPurpose.length === 0 ? 'text-red-500' : 'text-[#666]'}`}>Main Purpose of the Website</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {['Business Website', 'E-commerce Store', 'Portfolio', 'Booking Website'].map(p => {
                          const selected = formData.projectPurpose.includes(p);
                          return (
                            <div 
                              key={p} 
                              onClick={() => handleCheckboxChange(p, 'projectPurpose')}
                              className={`p-5 border cursor-pointer transition-all duration-300 flex items-start justify-between group
                                ${selected ? 'border-[#c5a059] bg-[#c5a059]/5' : 'border-[#222] hover:border-[#444] bg-transparent'}`}
                            >
                              <span className={`text-sm font-light ${selected ? 'text-[#c5a059]' : 'text-[#a0a0a0] group-hover:text-white'}`}>{p}</span>
                              <div className={`w-4 h-4 mt-0.5 border flex items-center justify-center transition-colors ${selected ? 'border-[#c5a059] bg-[#c5a059]' : 'border-[#444]'}`}>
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
                      onChange={(selected) => setFormData((prev: any) => ({ ...prev, projectFeatures: selected }))}
                    />
                  </div>
                )}

                {step === 4 && (
                  <div>
                    <h2 className="text-xl font-serif text-white mb-10 tracking-wide">04. Design & Technicals</h2>
                    <SelectField
                      label="Do you already have a logo?"
                      name="hasLogo"
                      value={formData.hasLogo}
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
                      onChange={(selected) => setFormData((prev: any) => ({ ...prev, stylePreferences: selected }))}
                    />
                    <SelectField
                      label="Content needs?"
                      name="contentNeeds"
                      value={formData.contentNeeds}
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
                    <h2 className="text-xl font-serif text-white mb-10 tracking-wide">05. Budget & Agreement</h2>
                    <SelectField
                      label="Estimated Budget"
                      name="budget"
                      value={formData.budget}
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
                      options={['Ready to start immediately', 'Planning for the future', 'Just scouting prices']}
                      onChange={(val) => {
                        setFormData((prev: any) => ({ ...prev, projectReadiness: val }));
                      }}
                      onBlur={() => setTouched((prev: any) => ({ ...prev, projectReadiness: true }))}
                      errorMessage={touched.projectReadiness && !formData.projectReadiness ? 'Please indicate your project readiness.' : ''}
                      placeholder="Select project readiness..."
                    />
                    
                    <InputField type="date" label="Desired launch date" name="launchDate" value={formData.launchDate} onChange={handleChange} onBlur={handleBlur} errorMessage={touched.launchDate && !formData.launchDate ? 'Desired launch date is required' : ''} />

                    <div 
                      className={`mt-10 p-6 border cursor-pointer transition-all duration-300 flex items-start gap-4 group 
                        ${formData.agreeDeposit ? 'border-[#c5a059] bg-[#c5a059]/5' : (touched.agreeDeposit && !formData.agreeDeposit) ? 'border-red-500 bg-transparent' : 'border-[#222] hover:border-[#444] bg-transparent'}`}
                      onClick={() => {
                        setFormData((prev: any) => ({ ...prev, agreeDeposit: !prev.agreeDeposit }));
                        setTouched((prev: any) => ({ ...prev, agreeDeposit: true }));
                      }}
                    >
                        <div className={`w-5 h-5 mt-0.5 border flex-shrink-0 flex items-center justify-center transition-colors 
                          ${formData.agreeDeposit ? 'border-[#c5a059] bg-[#c5a059]' : (touched.agreeDeposit && !formData.agreeDeposit) ? 'border-red-500' : 'border-[#555]'}`}>
                          {formData.agreeDeposit && <CheckCircle2 size={12} className="text-black" />}
                        </div>
                        <div>
                          <p className={`text-sm font-light leading-relaxed ${formData.agreeDeposit ? 'text-[#c5a059]' : (touched.agreeDeposit && !formData.agreeDeposit) ? 'text-red-500' : 'text-[#a0a0a0] group-hover:text-white'}`}>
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
                  className={`text-[10px] uppercase tracking-[0.2em] text-[#444] hover:text-[#c5a059] transition-all flex items-center gap-3 py-3 group ${step === 1 ? 'opacity-0 pointer-events-none' : ''}`}
                >
                  <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" /> Back
                </button>

                <button 
                  type="button" 
                  onClick={resetForm}
                  className="text-[10px] uppercase tracking-[0.2em] text-[#444] hover:text-red-500 transition-all py-3 border-b border-transparent hover:border-red-500/30"
                >
                  Restart Inquiry
                </button>
              </div>
              
              {step < 5 ? (
                <button 
                  type="button" 
                  onClick={handleNext} 
                  className="w-full sm:w-auto px-10 py-5 bg-white text-black text-[10px] uppercase tracking-[0.3em] font-bold hover:bg-[#c5a059] transition-all flex items-center justify-center gap-4 shadow-xl hover:shadow-[0_10px_30px_rgba(197,160,89,0.3)] group"
                >
                  Next Step <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </button>
              ) : (
                <button 
                  type="submit" 
                  disabled={!formData.agreeDeposit || isSubmitting}
                  className="w-full sm:w-auto px-10 py-5 bg-[#c5a059] text-black text-[10px] uppercase tracking-[0.3em] font-bold hover:bg-white disabled:opacity-50 disabled:hover:bg-[#c5a059] disabled:cursor-not-allowed transition-all flex items-center justify-center gap-4 shadow-xl group"
                >
                  {isSubmitting ? 'Processing...' : 'Secure My Inquiry'} <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </button>
              )}
            </div>

            <AnimatePresence>
              {submitError && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-6 p-4 bg-red-500/5 border border-red-500/20 text-center"
                >
                  <p className="text-red-500 text-[10px] uppercase tracking-widest font-bold">
                    {submitError}
                  </p>
                  <button 
                    onClick={() => setSubmitError(null)}
                    className="text-[8px] text-[#666] mt-2 underline hover:text-[#888] uppercase tracking-widest"
                  >
                    Dismiss
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </form>
        </div>
      </div>
    </div>
  );
}
