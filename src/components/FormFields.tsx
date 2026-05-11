import React, { useState, useRef } from 'react';
import { CheckCircle2, ChevronDown, Upload } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface InputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  errorMessage?: string;
  theme?: 'dark' | 'light';
}

export const InputField: React.FC<InputFieldProps> = ({ label, errorMessage, theme = 'dark', ...props }) => (
  <div className="mb-8 group">
    <label className={`block text-[10px] font-black uppercase tracking-[0.2em] mb-2 font-sans transition-colors ${errorMessage ? 'text-red-500' : (theme === 'dark' ? 'text-[#666] group-focus-within:text-[#c5a059]' : 'text-[#999] group-focus-within:text-[#c5a059]')}`}>{label}</label>
    <input
      {...props}
      className={`w-full px-0 py-3 bg-transparent border-b font-bold focus:ring-0 focus:border-[#c5a059] transition-colors focus:outline-none 
        ${theme === 'dark' ? 'text-[#e0e0e0] border-[#333] placeholder-[#555] hover:border-[#555]' : 'text-black border-[#eee] placeholder-[#bbb] hover:border-[#ddd]'} 
        ${errorMessage ? "border-red-500 hover:border-red-500" : ""}`}
    />
    {errorMessage && (
      <motion.p 
        initial={{ opacity: 0, y: -5 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-red-500 text-[10px] mt-2 font-light tracking-wide"
      >
        {errorMessage}
      </motion.p>
    )}
  </div>
);

export const PhoneField: React.FC<{
  label: string;
  errorMessage?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
  countryCode: string;
  onCountryCodeChange: (code: string) => void;
  name?: string;
  theme?: 'dark' | 'light';
}> = ({ label, errorMessage, value, onChange, onBlur, countryCode, onCountryCodeChange, name, theme = 'dark' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const countryCodes = [
    { code: '+1', label: 'US/CA (+1)' },
    { code: '+44', label: 'UK (+44)' },
    { code: '+61', label: 'AU (+61)' },
    { code: '+91', label: 'IN (+91)' },
    { code: '+49', label: 'DE (+49)' },
    { code: '+33', label: 'FR (+33)' },
    { code: '+81', label: 'JP (+81)' },
    { code: '+86', label: 'CN (+86)' },
    { code: '+55', label: 'BR (+55)' },
    { code: '+52', label: 'MX (+52)' },
    { code: '+27', label: 'ZA (+27)' },
    { code: '+234', label: 'NG (+234)' },
    { code: '+254', label: 'KE (+254)' },
    { code: '+7', label: 'RU/KZ (+7)' },
    { code: '+39', label: 'IT (+39)' },
    { code: '+34', label: 'ES (+34)' },
    { code: '+82', label: 'KR (+82)' },
    { code: '+62', label: 'ID (+62)' },
    { code: '+90', label: 'TR (+90)' },
    { code: '+31', label: 'NL (+31)' },
    { code: '+41', label: 'CH (+41)' },
    { code: '+46', label: 'SE (+46)' },
    { code: '+65', label: 'SG (+65)' },
    { code: '+60', label: 'MY (+60)' },
    { code: '+63', label: 'PH (+63)' },
    { code: '+66', label: 'TH (+66)' },
    { code: '+84', label: 'VN (+84)' },
    { code: '+92', label: 'PK (+92)' },
    { code: '+880', label: 'BD (+880)' },
    { code: '+20', label: 'EG (+20)' },
    { code: '+971', label: 'AE (+971)' },
    { code: '+966', label: 'SA (+966)' },
    { code: '+212', label: 'MA (+212)' },
    { code: '+54', label: 'AR (+54)' },
    { code: '+56', label: 'CL (+56)' },
    { code: '+57', label: 'CO (+57)' },
    { code: '+51', label: 'PE (+51)' },
  ];

  return (
    <div ref={containerRef} className={`mb-8 group relative ${isOpen ? 'z-50' : 'z-30'}`}>
      <label className={`block text-[10px] font-black uppercase tracking-[0.2em] mb-2 font-sans transition-colors ${errorMessage ? 'text-red-500' : (theme === 'dark' ? 'text-[#666] group-focus-within:text-[#c5a059]' : 'text-[#999] group-focus-within:text-[#c5a059]')}`}>{label}</label>
      <div className={`flex border-b transition-colors relative ${errorMessage ? 'border-red-500' : (theme === 'dark' ? 'border-[#333] hover:border-[#555] focus-within:border-[#c5a059]' : 'border-[#eee] hover:border-[#ddd] focus-within:border-[#c5a059]')}`}>
        <div 
          className={`flex items-center gap-1 min-w-[80px] bg-transparent py-3 pr-2 cursor-pointer font-bold text-sm transition-colors ${theme === 'dark' ? 'text-[#e0e0e0] hover:text-white' : 'text-black hover:text-[#c5a059]'}`}
          onClick={() => setIsOpen(!isOpen)}
        >
          {countryCode} <ChevronDown size={14} className={`${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'} transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
        </div>
        
        <AnimatePresence>
          {isOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
              <motion.div 
                initial={{ opacity: 0, y: -10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.98 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className={`absolute top-full left-0 w-64 border mt-2 z-20 flex flex-col shadow-[0_20px_50px_rgba(0,0,0,0.4)] rounded-sm overflow-hidden ${theme === 'dark' ? 'bg-[#111] border-[#222]' : 'bg-white border-[#eee]'}`}
              >
                <div className="max-h-60 overflow-y-auto px-2 py-2 custom-scrollbar">
                  {countryCodes.map(c => {
                    const isSelected = countryCode === c.code;
                    return (
                      <div
                        key={c.code}
                        className={`flex justify-between items-center p-3 text-sm cursor-pointer mb-1 rounded-sm transition-all ${isSelected ? 'bg-[#c5a059]/20 text-[#c5a059] font-medium' : (theme === 'dark' ? 'text-[#888] hover:bg-[#c5a059]/10 hover:text-white' : 'text-[#666] hover:bg-[#c5a059]/10 hover:text-black')}`}
                        onClick={() => {
                          onCountryCodeChange(c.code);
                          setIsOpen(false);
                        }}
                      >
                        <span>{c.label}</span>
                        <div className={`w-4 h-4 border flex items-center justify-center transition-colors ${isSelected ? 'bg-[#c5a059] border-[#c5a059]' : (theme === 'dark' ? 'border-[#333]' : 'border-[#eee]')}`}>
                           {isSelected && <CheckCircle2 size={12} className="text-black" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        <input
          className={`flex-1 px-2 py-3 bg-transparent font-medium focus:ring-0 focus:outline-none ${theme === 'dark' ? 'text-[#e0e0e0] placeholder-[#444]' : 'text-black placeholder-[#bbb]'}`}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          name={name}
          type="tel"
          placeholder="Phone number"
        />
      </div>
      {errorMessage && (
        <motion.p 
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-red-500 text-[10px] mt-2 font-light tracking-wide"
        >
          {errorMessage}
        </motion.p>
      )}
    </div>
  );
};

interface TextAreaFieldProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  errorMessage?: string;
  theme?: 'dark' | 'light';
}

export const TextAreaField: React.FC<TextAreaFieldProps> = ({ label, errorMessage, theme = 'dark', maxLength, value, ...props }) => {
  const currentLength = value ? String(value).length : 0;
  
  return (
    <div className="mb-8 group">
      <div className="flex justify-between items-end mb-2">
        <label className={`block text-[10px] font-black uppercase tracking-[0.2em] font-sans transition-colors ${errorMessage ? 'text-red-500' : (theme === 'dark' ? 'text-[#666] group-focus-within:text-[#c5a059]' : 'text-[#999] group-focus-within:text-[#c5a059]')}`}>{label}</label>
        {maxLength && (
          <span className={`text-[9px] font-mono tracking-widest ${currentLength > maxLength * 0.9 ? 'text-red-500' : (theme === 'dark' ? 'text-[#444]' : 'text-[#bbb]')}`}>
            {currentLength}/{maxLength}
          </span>
        )}
      </div>
      <textarea
        {...props}
        value={value}
        maxLength={maxLength}
        className={`w-full px-0 py-3 bg-transparent border-b font-bold focus:ring-0 focus:border-[#c5a059] transition-colors focus:outline-none resize-none min-h-[100px]
          ${theme === 'dark' ? 'text-[#e0e0e0] border-[#333] placeholder-[#555] hover:border-[#555]' : 'text-black border-[#eee] placeholder-[#bbb] hover:border-[#ddd]'} 
          ${errorMessage ? "border-red-500 hover:border-red-500" : ""}`}
        rows={3}
      />
      {errorMessage && (
        <motion.p 
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-red-500 text-[10px] mt-2 font-light tracking-wide"
        >
          {errorMessage}
        </motion.p>
      )}
    </div>
  );
};

export const MultiSelect: React.FC<{
  label: string;
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
  errorMessage?: string;
  theme?: 'dark' | 'light';
}> = ({ label, options, selected, onChange, errorMessage, theme = 'dark' }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={`mb-8 relative group ${isOpen ? 'z-50' : 'z-30'}`}>
      <label className={`block text-[10px] font-bold uppercase tracking-[0.2em] mb-2 font-sans transition-colors ${errorMessage ? 'text-red-500' : (theme === 'dark' ? 'text-[#666] group-focus-within:text-[#c5a059]' : 'text-[#999] group-focus-within:text-[#c5a059]')}`}>{label}</label>
      <div
        className={`w-full px-0 py-3 bg-transparent border-b font-bold focus:ring-0 focus:border-[#c5a059] transition-colors focus:outline-none cursor-pointer flex justify-between items-center 
          ${theme === 'dark' ? 'border-[#333] hover:border-[#555]' : 'border-[#eee] hover:border-[#ddd]'} ${errorMessage ? "border-red-500" : ""}`}
        onClick={() => setIsOpen(!isOpen)}
      >
         <span className={selected.length === 0 ? (theme === 'dark' ? "text-[#444]" : "text-[#bbb]") : (theme === 'dark' ? "text-[#e0e0e0]" : "text-black")}>{selected.length === 0 ? "Select options..." : `${selected.length} selected`}</span>
         <ChevronDown size={16} className={`${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'} transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
      </div>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
            <motion.div 
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className={`absolute top-full left-0 w-full border mt-2 z-20 flex flex-col shadow-[0_20px_50px_rgba(0,0,0,0.4)] rounded-sm overflow-hidden ${theme === 'dark' ? 'bg-[#111] border-[#222]' : 'bg-white border-[#eee]'}`}
            >
              <div className="max-h-60 overflow-y-auto px-2 py-2 custom-scrollbar">
                {options.map(option => (
                  <div 
                    key={option} 
                    className={`flex items-center justify-between p-3 cursor-pointer text-sm mb-1 rounded-sm transition-all ${selected.includes(option) ? 'bg-[#c5a059]/20 text-[#c5a059] font-medium' : (theme === 'dark' ? 'text-[#888] hover:bg-[#c5a059]/10 hover:text-white' : 'text-[#666] hover:bg-[#c5a059]/10 hover:text-black')} `}
                    onClick={() => {
                      if (selected.includes(option)) {
                        onChange(selected.filter(item => item !== option));
                      } else {
                        onChange([...selected, option]);
                      }
                    }}
                  >
                    <span>{option}</span>
                    <div className={`w-4 h-4 border flex items-center justify-center transition-colors ${selected.includes(option) ? 'bg-[#c5a059] border-[#c5a059]' : (theme === 'dark' ? 'border-[#333]' : 'border-[#eee]')}`}>
                      {selected.includes(option) && <CheckCircle2 size={12} className="text-black" />}
                    </div>
                  </div>
                ))}
              </div>
              <div className={`border-t p-4 ${theme === 'dark' ? 'border-[#222] bg-[#0a0a0a]' : 'border-[#eee] bg-[#f9f9f9]'}`}>
                <button
                  type="button"
                  className={`w-full py-3 border font-semibold uppercase tracking-widest text-[10px] transition-all ${theme === 'dark' ? 'bg-[#111] border-[#222] text-[#e0e0e0] hover:bg-[#c5a059] hover:text-black hover:border-[#c5a059]' : 'bg-white border-[#eee] text-[#666] hover:bg-[#c5a059] hover:text-black hover:border-[#c5a059]'}`}
                  onClick={() => setIsOpen(false)}
                >
                  Confirm Selection
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      {errorMessage && (
        <motion.p 
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-red-500 text-[10px] mt-2 font-light tracking-wide"
        >
          {errorMessage}
        </motion.p>
      )}
    </div>
  )
}

export const SelectField: React.FC<{
  label: string;
  name: string;
  options: { label: string; value: string }[] | string[];
  value: string;
  onChange: (value: string) => void;
  onBlur?: (e: any) => void;
  errorMessage?: string;
  placeholder?: string;
  theme?: 'dark' | 'light';
}> = ({ label, name, options, value, onChange, onBlur, errorMessage, placeholder = "Select option...", theme = 'dark' }) => {
  const [isOpen, setIsOpen] = useState(false);

  let displayValue = "";
  if (value) {
    const selectedOpt = options.find(o => (typeof o === 'string' ? o : o.value) === value);
    displayValue = selectedOpt ? (typeof selectedOpt === 'string' ? selectedOpt : selectedOpt.label) : value;
  }

  return (
    <div className={`mb-8 relative group ${isOpen ? 'z-50' : 'z-30'}`}>
      <label className={`block text-[10px] font-bold uppercase tracking-[0.2em] mb-2 font-sans transition-colors ${errorMessage ? 'text-red-500' : (theme === 'dark' ? 'text-[#666] group-focus-within:text-[#c5a059]' : 'text-[#999] group-focus-within:text-[#c5a059]')}`}>{label}</label>
      <div
        className={`w-full px-0 py-3 bg-transparent border-b font-bold focus:ring-0 focus:border-[#c5a059] transition-colors focus:outline-none cursor-pointer flex justify-between items-center 
          ${theme === 'dark' ? 'border-[#333] hover:border-[#555]' : 'border-[#eee] hover:border-[#ddd]'} ${errorMessage ? "border-red-500" : ""}`}
        onClick={() => setIsOpen(!isOpen)}
      >
         <span className={displayValue ? (theme === 'dark' ? "text-[#e0e0e0]" : "text-black") : (theme === 'dark' ? "text-[#444]" : "text-[#bbb]")}>{displayValue || placeholder}</span>
         <ChevronDown size={16} className={`${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'} transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
      </div>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => {
              setIsOpen(false);
              if (onBlur) onBlur({ target: { name }});
            }} />
            <motion.div 
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className={`absolute top-full left-0 w-full border mt-2 z-20 flex flex-col shadow-[0_20px_50px_rgba(0,0,0,0.4)] rounded-sm overflow-hidden ${theme === 'dark' ? 'bg-[#111] border-[#222]' : 'bg-white border-[#eee]'}`}
            >
              <div className="max-h-60 overflow-y-auto px-2 py-2 custom-scrollbar">
                {options.map(option => {
                   const optValue = typeof option === 'string' ? option : option.value;
                   const optLabel = typeof option === 'string' ? option : option.label;
                   const isSelected = value === optValue;
                   return (
                     <div 
                       key={optValue} 
                       className={`flex items-center justify-between p-3 cursor-pointer text-sm mb-1 rounded-sm transition-all ${isSelected ? 'bg-[#c5a059]/20 text-[#c5a059] font-medium' : (theme === 'dark' ? 'text-[#888] hover:bg-[#c5a059]/10 hover:text-white' : 'text-[#666] hover:bg-[#c5a059]/10 hover:text-black')}`}
                       onClick={() => {
                          onChange(optValue);
                          setIsOpen(false);
                       }}
                     >
                        <span>{optLabel}</span>
                        <div className={`w-4 h-4 border flex items-center justify-center transition-colors ${isSelected ? 'bg-[#c5a059] border-[#c5a059]' : (theme === 'dark' ? 'border-[#333]' : 'border-[#eee]')}`}>
                           {isSelected && <CheckCircle2 size={12} className="text-black" />}
                        </div>
                     </div>
                   );
                })}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      {errorMessage && (
        <motion.p 
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-red-500 text-[10px] mt-2 font-light tracking-wide"
        >
          {errorMessage}
        </motion.p>
      )}
    </div>
  )
}

export const FileUploadField: React.FC<{
  label: string;
  onChange: (base64: string, fileName: string) => void;
  value?: string;
  fileName?: string;
  errorMessage?: string;
  theme?: 'dark' | 'light';
}> = ({ label, onChange, value, fileName, errorMessage, theme = 'dark' }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  const [fileError, setFileError] = useState<string | null>(null);

  const handleFileChange = (file: File) => {
    if (!file) return;
    setFileError(null);

    if (file.size > 0.5 * 1024 * 1024) {
      setFileError("File too large. Please upload a file smaller than 500KB to ensure successful submission.");
      return;
    }

    if (file.type.startsWith('image/')) {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          onChange(dataUrl, file.name);
        }
        URL.revokeObjectURL(objectUrl);
      };
      img.src = objectUrl;
    } else {
      const reader = new FileReader();
      reader.onloadend = () => {
        onChange(reader.result as string, file.name);
      }
      reader.readAsDataURL(file);
    }
  }

  return (
    <div className="mb-8 group">
      <label className={`block text-[10px] font-bold uppercase tracking-[0.2em] mb-2 font-sans transition-colors ${errorMessage ? 'text-red-500' : (theme === 'dark' ? 'text-[#666] group-focus-within:text-[#c5a059]' : 'text-[#999] group-focus-within:text-[#c5a059]')}`}>{label}</label>
      <div 
        className={`w-full p-6 border border-dashed transition-all cursor-pointer flex items-center justify-center flex-col rounded-none
          ${isDragActive ? 'border-[#c5a059] bg-[#c5a059]/5' : errorMessage ? 'border-red-500 bg-transparent' : (theme === 'dark' ? 'border-[#333] hover:border-[#555] bg-transparent' : 'border-[#eee] hover:border-[#ddd] bg-transparent')}`}
        onDragOver={(e) => { e.preventDefault(); setIsDragActive(true); }}
        onDragLeave={() => setIsDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragActive(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleFileChange(file);
        }}
        onClick={() => fileInputRef.current?.click()}
      >
        <input 
          type="file" 
          ref={fileInputRef} 
          className="hidden" 
          accept="image/*,.pdf"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileChange(file);
          }}
        />
        {value ? (
           <div className="flex flex-col items-center">
              <CheckCircle2 size={24} className="text-[#c5a059] mb-2" />
              <span className={`text-sm font-light text-center break-all ${theme === 'dark' ? 'text-[#e0e0e0]' : 'text-black'}`}>{fileName || 'File uploaded'}</span>
              <div className="flex gap-4 mt-2">
                <span className={`text-[9px] uppercase tracking-widest hover:text-[#c5a059] font-bold ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Click to Replace</span>
                <button 
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange('', '');
                  }}
                  className="text-red-500/60 hover:text-red-500 text-[9px] uppercase tracking-widest font-black"
                >
                  Remove Asset
                </button>
              </div>
           </div>
        ) : (
           <div className="flex flex-col items-center">
              <Upload size={24} className={`mb-2 group-hover:text-[#c5a059] transition-colors ${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'}`} />
              <span className={`text-sm font-light text-center transition-colors ${theme === 'dark' ? 'text-[#888] group-hover:text-[#e0e0e0]' : 'text-[#888] group-hover:text-black'}`}>Drag & drop your logo here, or <span className="text-[#c5a059]">click to browse</span></span>
           </div>
        )}
      </div>
      {(errorMessage || fileError) && (
        <motion.p 
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-red-500 text-[10px] mt-2 font-light tracking-wide"
        >
          {errorMessage || fileError}
        </motion.p>
      )}
    </div>
  );
}

