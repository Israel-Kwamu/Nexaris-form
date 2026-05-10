import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ChevronLeft, ChevronRight, Search, X, Maximize2, LogOut, ChevronDown } from 'lucide-react';

export default function AdminDashboard() {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // Pagination state
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);

  // Search/Filter state
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modal state
  const [selectedLead, setSelectedLead] = useState<any>(null);

  const [totalPages, setTotalPages] = useState(1);
  const [totalLeads, setTotalLeads] = useState(0);

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      navigate('/admin/login');
    }
  }, []);

  useEffect(() => {
    const handler = setTimeout(() => {
      // Reset to page 1 on new search
      if (page !== 1 && searchTerm !== '') {
        setPage(1);
      } else {
        fetchLeads();
      }
    }, 300);

    return () => clearTimeout(handler);
  }, [searchTerm, page, pageSize]);

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(`/api/leads?page=${page}&limit=${pageSize}&search=${encodeURIComponent(searchTerm)}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        if (response.status === 401) {
          localStorage.removeItem('adminToken');
          navigate('/admin/login');
          return;
        }
        throw new Error('Failed to fetch leads');
      }

      const data = await response.json();
      setLeads(data.leads);
      setTotalPages(data.totalPages);
      setTotalLeads(data.total);
      setHasNext(page < data.totalPages);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchNextPage = () => {
    if (page < totalPages) {
      setPage(prev => prev + 1);
    }
  };

  const fetchPrevPage = () => {
    if (page > 1) {
      setPage(prev => prev - 1);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    navigate('/admin/login');
  };

  // Filtered leads are now just the leads from the API
  const filteredLeads = leads;

  return (
    <div className="min-h-screen bg-[#050505] text-[#e0e0e0] font-sans">
      <header className="border-b border-[#111] bg-[#000] p-6 sticky top-0 z-40 backdrop-blur-md bg-black/80">
        <div className="max-w-7xl mx-auto flex justify-between items-center w-full">
          <div>
            <h1 className="text-xl font-serif text-white tracking-tight">Admin <span className="text-[#c5a059]">Dashboard.</span></h1>
            <p className="text-[#555] text-[10px] uppercase tracking-[0.2em] mt-1 font-medium italic">Lead Management Intelligence</p>
          </div>
          <button 
            onClick={handleLogout} 
            className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-[#666] hover:text-[#c5a059] transition-all border border-[#222] px-4 py-2 hover:border-[#c5a059]/50"
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      </header>
      
      <main className="p-6 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
          <div className="relative w-full md:w-96 group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#666] group-focus-within:text-[#c5a059] transition-colors" size={16} />
            <input 
              type="text" 
              placeholder="Search current page..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#111] border border-[#222] pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-[#c5a059] transition-colors text-white"
            />
          </div>
          
          <div className="flex items-center gap-4 text-sm w-full md:w-auto justify-between md:justify-end">
            <label className="text-[#888]">Rows per page:</label>
            <div className="relative group">
              <select 
                value={pageSize} 
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="appearance-none bg-[#111] border border-[#222] px-6 py-2 pr-10 text-white focus:outline-none focus:border-[#c5a059] transition-colors cursor-pointer rounded-sm"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#666] pointer-events-none group-hover:text-[#c5a059] transition-colors" />
            </div>
          </div>
        </div>

        <div className="border border-[#222] bg-[#000] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#222] bg-[#0a0a0a]">
                <th className="p-4 text-[10px] uppercase tracking-widest text-[#666] font-medium">Date</th>
                <th className="p-4 text-[10px] uppercase tracking-widest text-[#666] font-medium">Name</th>
                <th className="p-4 text-[10px] uppercase tracking-widest text-[#666] font-medium">Business</th>
                <th className="p-4 text-[10px] uppercase tracking-widest text-[#666] font-medium">Email</th>
                <th className="p-4 text-[10px] uppercase tracking-widest text-[#666] font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-[#666]">Loading leads...</td>
                </tr>
              ) : filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-[#666]">No leads found.</td>
                </tr>
              ) : (
                filteredLeads.map(lead => (
                  <tr key={lead.id} className="border-b border-[#111] hover:bg-[#111] transition-colors">
                    <td className="p-4 text-sm text-[#888]">
                      {lead.createdAt ? format(new Date(lead.createdAt), 'MMM d, yyyy') : 'N/A'}
                    </td>
                    <td className="p-4 text-sm font-medium text-white">{lead.fullName}</td>
                    <td className="p-4 text-sm text-[#888]">{lead.businessName || '-'}</td>
                    <td className="p-4 text-sm text-[#888]">{lead.email}</td>
                    <td className="p-4 text-right">
                      <button 
                        onClick={() => setSelectedLead(lead)}
                        className="text-[#c5a059] hover:text-white transition-colors p-2"
                      >
                        <Maximize2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="flex items-center justify-between mt-6">
          <span className="text-[#666] text-sm">Page {page} of {Math.max(1, totalPages)} ({totalLeads} total leads)</span>
          <div className="flex gap-2">
            <button 
              onClick={fetchPrevPage}
              disabled={page === 1 || loading}
              className="p-2 border border-[#222] bg-[#111] hover:bg-[#222] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <ChevronLeft size={16} />
            </button>
            <button 
              onClick={fetchNextPage}
              disabled={!hasNext || loading}
              className="p-2 border border-[#222] bg-[#111] hover:bg-[#222] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </main>

      {/* Lead Detail Modal */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#050505] border border-[#222] w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl">
            <div className="p-6 border-b border-[#222] flex justify-between items-center bg-[#0a0a0a]">
              <div>
                <h2 className="text-xl font-serif text-white">{selectedLead.fullName}</h2>
                <p className="text-xs text-[#888]">{selectedLead.email}</p>
              </div>
              <button 
                onClick={() => setSelectedLead(null)}
                className="p-2 text-[#666] hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto w-full grid md:grid-cols-2 gap-8 text-sm">
              <div className="space-y-6">
                <div>
                  <h3 className="text-[10px] uppercase tracking-widest text-[#c5a059] mb-2 font-medium">Business Details</h3>
                  <p className="text-[#888] mb-1"><strong className="text-[#e0e0e0]">Company:</strong> <span className="font-bold text-white">{selectedLead.businessName || 'N/A'}</span></p>
                  <p className="text-[#888]"><strong className="text-[#e0e0e0]">Phone:</strong> <span className="font-bold text-white">{selectedLead.countryCode ? selectedLead.countryCode + ' ' : ''}{selectedLead.phoneNumber || 'N/A'}</span></p>
                  <p className="text-[#888]"><strong className="text-[#e0e0e0]">Contact via:</strong> <span className="font-bold text-white">{selectedLead.preferredContactMethod || 'N/A'}</span></p>
                </div>
                <div>
                  <h3 className="text-[10px] uppercase tracking-widest text-[#c5a059] mb-2 font-medium">Business Overview</h3>
                  <p className="text-[#888] mb-4"><strong className="text-[#e0e0e0]">What they do:</strong> <br/><span className="font-bold text-white">{selectedLead.whatDoesBusinessDo || 'N/A'}</span></p>
                  <p className="text-[#888]"><strong className="text-[#e0e0e0]">Unique value:</strong> <br/><span className="font-bold text-white">{selectedLead.uniqueAboutBusiness || 'N/A'}</span></p>
                </div>
                <div>
                  <h3 className="text-[10px] uppercase tracking-widest text-[#c5a059] mb-2 font-medium">Features & Scope</h3>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {selectedLead.projectFeatures?.map((f: string) => (
                      <span key={f} className="px-2 py-1 bg-[#111] border border-[#222] text-xs text-[#a0a0a0]">{f}</span>
                    ))}
                  </div>
                </div>
              </div>
              
              <div className="space-y-6">
                <div>
                  <h3 className="text-[10px] uppercase tracking-widest text-[#c5a059] mb-2 font-medium">Design & Technicals</h3>
                  <p className="text-[#888] mb-1"><strong className="text-[#e0e0e0]">Has Logo:</strong> <span className="font-bold text-white">{selectedLead.hasLogo || 'N/A'}</span></p>
                  {selectedLead.logoFile && (
                    <div className="my-3">
                       <strong className="text-[#e0e0e0] block mb-2 text-sm">Logo Uploaded:</strong>
                       {selectedLead.logoFile.startsWith('data:image/') ? (
                         <img src={selectedLead.logoFile} alt="Uploaded logo" className="max-h-32 rounded border border-[#222]" />
                       ) : (
                         <a href={selectedLead.logoFile} download={selectedLead.logoFileName || 'logo'} className="text-[#c5a059] underline text-sm">{selectedLead.logoFileName || 'Download Logo'}</a>
                       )}
                    </div>
                  )}
                  <p className="text-[#888] mb-2"><strong className="text-[#e0e0e0]">Content Needs:</strong> <span className="font-bold text-white">{selectedLead.contentNeeds || 'N/A'}</span></p>
                  <div className="flex flex-wrap gap-2">
                    {selectedLead.stylePreferences?.map((s: string) => (
                      <span key={s} className="px-2 py-1 bg-[#111] border border-[#c5a059]/30 text-xs text-[#e0e0e0]">{s}</span>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="text-[10px] uppercase tracking-widest text-[#c5a059] mb-2 font-medium">Budget & Timeline</h3>
                  <p className="text-[#888] mb-1"><strong className="text-[#e0e0e0]">Budget:</strong> <span className="font-bold text-white">{selectedLead.budget || 'N/A'}</span></p>
                  <p className="text-[#888] mb-1"><strong className="text-[#e0e0e0]">Launch Date:</strong> <span className="font-bold text-white">{selectedLead.launchDate || 'N/A'}</span></p>
                  <p className="text-[#888]"><strong className="text-[#e0e0e0]">Readiness:</strong> <span className="font-bold text-white">{selectedLead.projectReadiness || 'N/A'}</span></p>
                </div>
                
                <div className="p-4 bg-[#c5a059]/5 border border-[#c5a059]/20">
                  <p className="text-[#c5a059] text-xs italic">
                    {selectedLead.agreeDeposit ? "✓ Client agreed to upfront deposit" : "Client did not agree to deposit"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
