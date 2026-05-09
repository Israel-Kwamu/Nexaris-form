import React, { useState, useRef } from 'react';
import { CheckCircle2, ChevronDown, Upload } from 'lucide-react';

const inputClasses = "w-full px-0 py-3 bg-transparent border-b border-[#333] text-[#e0e0e0] font-light focus:ring-0 focus:border-[#c5a059] placeholder-[#444] transition-colors focus:outline-none";

interface InputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  errorMessage?: string;
}

export const InputField: React.FC<InputFieldProps> = ({ label, errorMessage, ...props }) => (
  <div className="mb-8 group">
    <label className="block text-[10px] uppercase tracking-[0.2em] text-[#666] mb-2 font-sans group-focus-within:text-[#c5a059] transition-colors">{label}</label>
    <input
      {...props}
      className={`${inputClasses} ${errorMessage ? "border-red-500" : ""}`}
    />
    {errorMessage && <p className="text-red-500 text-[10px] mt-2 font-light tracking-wide">{errorMessage}</p>}
  </div>
);

interface TextAreaFieldProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  errorMessage?: string;
}

export const TextAreaField: React.FC<TextAreaFieldProps> = ({ label, errorMessage, ...props }) => (
  <div className="mb-8 group">
    <label className="block text-[10px] uppercase tracking-[0.2em] text-[#666] mb-2 font-sans group-focus-within:text-[#c5a059] transition-colors">{label}</label>
    <textarea
      {...props}
      className={`${inputClasses} resize-none ${errorMessage ? "border-red-500" : ""}`}
      rows={3}
    />
    {errorMessage && <p className="text-red-500 text-[10px] mt-2 font-light tracking-wide">{errorMessage}</p>}
  </div>
);

export const MultiSelect: React.FC<{
  label: string;
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
}> = ({ label, options, selected, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="mb-8 relative z-20 group">
      <label className="block text-[10px] uppercase tracking-[0.2em] text-[#666] mb-2 group-focus-within:text-[#c5a059] transition-colors">{label}</label>
      <div
        className={`${inputClasses} cursor-pointer flex justify-between items-center bg-transparent`}
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
      >
         <span className={selected.length === 0 ? "text-[#444]" : "text-[#e0e0e0]"}>{selected.length === 0 ? "Select options..." : `${selected.length} selected`}</span>
         <ChevronDown size={16} className={`text-[#666] transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
      </div>
      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={(e) => { e.stopPropagation(); setIsOpen(false); }} />
          <div className="absolute top-full left-0 w-full bg-[#050505] border border-[#333] mt-2 z-20 flex flex-col shadow-2xl">
            <div className="max-h-60 overflow-y-auto px-2 py-2 custom-scrollbar">
            {options.map(option => (
               <div 
                 key={option} 
                 className={`flex items-center justify-between p-3 cursor-pointer text-sm mb-1 rounded transition-all ${selected.includes(option) ? 'bg-[#c5a059]/20 text-[#c5a059]' : 'text-[#888] hover:bg-[#c5a059]/10 hover:text-[#c5a059]'} `}
                 onClick={(e) => {
                   e.stopPropagation();
                   if (selected.includes(option)) {
                     onChange(selected.filter(item => item !== option));
                   } else {
                     onChange([...selected, option]);
                   }
                 }}
               >
                  <span>{option}</span>
                  <div className={`w-4 h-4 border flex items-center justify-center transition-colors ${selected.includes(option) ? 'bg-[#c5a059] border-[#c5a059]' : 'border-[#333]'}`}>
                     {selected.includes(option) && <CheckCircle2 size={12} className="text-black" />}
                  </div>
               </div>
            ))}
          </div>
          <div className="border-t border-[#333] p-4 bg-[#000]">
             <button
               type="button"
               className="w-full py-3 bg-[#111] text-[#e0e0e0] font-semibold uppercase tracking-widest text-[10px] hover:bg-[#c5a059] hover:text-black transition-colors"
               onClick={(e) => { e.stopPropagation(); setIsOpen(false); }}
             >
               Confirm Selection
             </button>
          </div>
        </div>
        </>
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
}> = ({ label, name, options, value, onChange, onBlur, errorMessage, placeholder = "Select option..." }) => {
  const [isOpen, setIsOpen] = useState(false);

  let displayValue = "";
  if (value) {
    const selectedOpt = options.find(o => (typeof o === 'string' ? o : o.value) === value);
    displayValue = selectedOpt ? (typeof selectedOpt === 'string' ? selectedOpt : selectedOpt.label) : value;
  }

  return (
    <div className="mb-8 relative z-10 group">
      <label className="block text-[10px] uppercase tracking-[0.2em] text-[#666] mb-2 font-sans group-focus-within:text-[#c5a059] transition-colors">{label}</label>
      <div
        className={`${inputClasses} cursor-pointer flex justify-between items-center bg-transparent ${errorMessage ? "border-red-500" : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
      >
         <span className={displayValue ? "text-[#e0e0e0]" : "text-[#444]"}>{displayValue || placeholder}</span>
         <ChevronDown size={16} className={`text-[#666] transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
      </div>
      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={(e) => {
            e.stopPropagation();
            setIsOpen(false);
            if (onBlur) onBlur({ target: { name }});
          }} />
          <div className="absolute top-full left-0 w-full bg-[#050505] border border-[#333] mt-2 z-20 flex flex-col shadow-2xl">
            <div className="max-h-60 overflow-y-auto px-2 py-2 custom-scrollbar">
              {options.map(option => {
                 const optValue = typeof option === 'string' ? option : option.value;
                 const optLabel = typeof option === 'string' ? option : option.label;
                 const isSelected = value === optValue;
                 return (
                   <div 
                     key={optValue} 
                     className={`flex items-center justify-between p-3 cursor-pointer text-sm mb-1 rounded transition-all ${isSelected ? 'bg-[#c5a059]/20 text-[#c5a059]' : 'text-[#888] hover:bg-[#c5a059]/10 hover:text-[#c5a059]'}`}
                     onClick={(e) => {
                        e.stopPropagation();
                        onChange(optValue);
                     }}
                   >
                      <span>{optLabel}</span>
                      <div className={`w-4 h-4 border rounded-full flex items-center justify-center transition-colors ${isSelected ? 'border-[#c5a059] bg-[#c5a059]' : 'border-[#333]'}`}>
                         {isSelected && <div className="w-1.5 h-1.5 bg-black rounded-full" />}
                      </div>
                   </div>
                 );
              })}
            </div>
            <div className="border-t border-[#333] p-4 bg-[#000]">
               <button
                 type="button"
                 className="w-full py-3 bg-[#111] text-[#e0e0e0] font-semibold uppercase tracking-widest text-[10px] hover:bg-[#c5a059] hover:text-black transition-colors"
                 onClick={(e) => {
                   e.stopPropagation();
                   setIsOpen(false);
                   if (onBlur) onBlur({ target: { name }});
                 }}
               >
                 Confirm Selection
               </button>
            </div>
          </div>
        </>
      )}
      {errorMessage && <p className="text-red-500 text-[10px] mt-2 font-light tracking-wide">{errorMessage}</p>}
    </div>
  )
}

export const FileUploadField: React.FC<{
  label: string;
  onChange: (base64: string, fileName: string) => void;
  value?: string;
  fileName?: string;
  errorMessage?: string;
}> = ({ label, onChange, value, fileName, errorMessage }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  const handleFileChange = (file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      onChange(reader.result as string, file.name);
    }
    reader.readAsDataURL(file);
  }

  return (
    <div className="mb-8 group">
      <label className="block text-[10px] uppercase tracking-[0.2em] text-[#666] mb-2 font-sans group-focus-within:text-[#c5a059] transition-colors">{label}</label>
      <div 
        className={`w-full p-6 border border-dashed ${isDragActive ? 'border-[#c5a059] bg-[#c5a059]/5' : errorMessage ? 'border-red-500 bg-transparent' : 'border-[#333] hover:border-[#555] bg-transparent'} rounded-none flex items-center justify-center flex-col cursor-pointer transition-all`}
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
              <span className="text-sm text-[#e0e0e0] font-light text-center break-all">{fileName || 'File uploaded'}</span>
              <span className="text-xs text-[#666] mt-1 hover:text-[#c5a059]">Click or drag to replace</span>
           </div>
        ) : (
           <div className="flex flex-col items-center">
              <Upload size={24} className="text-[#666] mb-2 group-hover:text-[#c5a059] transition-colors" />
              <span className="text-sm text-[#888] font-light text-center group-hover:text-[#e0e0e0] transition-colors">Drag & drop your logo here, or <span className="text-[#c5a059]">click to browse</span></span>
           </div>
        )}
      </div>
      {errorMessage && <p className="text-red-500 text-[10px] mt-2 font-light tracking-wide">{errorMessage}</p>}
    </div>
  );
}

