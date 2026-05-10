import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, Search, X, Maximize2, LogOut, ChevronDown, RefreshCw, BarChart3, Clock, CheckCircle, XCircle } from 'lucide-react';

export default function AdminDashboard() {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>({ total: 0, new: 0, pending: 0, completed: 0, rejected: 0 });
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

  // Auto-refresh every 60 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (!loading) fetchLeads();
    }, 60000);
    return () => clearInterval(interval);
  }, [loading, page, pageSize, searchTerm]);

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
      if (data.stats) setStats(data.stats);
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

  const updateLeadStatus = async (id: number, status: string) => {
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(`/api/leads/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });

      if (response.ok) {
        // Refresh local state or just fetch again
        fetchLeads();
        if (selectedLead && selectedLead.id === id) {
          setSelectedLead({ ...selectedLead, status });
        }
      }
    } catch (err) {
      console.error("Failed to update status", err);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'text-yellow-500 border-yellow-500/20 bg-yellow-500/5';
      case 'completed': return 'text-green-500 border-green-500/20 bg-green-500/5';
      case 'rejected': return 'text-red-500 border-red-500/20 bg-red-500/5';
      default: return 'text-[#c5a059] border-[#c5a059]/20 bg-[#c5a059]/5';
    }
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
        {/* Analysis Section */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-10">
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-6 bg-[#000] border border-[#111] shadow-xl"
          >
            <div className="flex justify-between items-start mb-4">
              <BarChart3 className="text-[#666]" size={16} />
              <span className="text-[10px] uppercase tracking-widest text-[#444] font-bold">Total</span>
            </div>
            <p className="text-3xl font-serif text-white">{stats.total}</p>
            <p className="text-[9px] uppercase tracking-[0.2em] text-[#444] mt-2">All Inquiries</p>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="p-6 bg-[#000] border border-[#111] shadow-xl border-l-[#c5a059] border-l-2"
          >
            <div className="flex justify-between items-start mb-4">
              <RefreshCw className="text-[#c5a059]" size={16} />
              <span className="text-[10px] uppercase tracking-widest text-[#c5a059] font-bold">New</span>
            </div>
            <p className="text-3xl font-serif text-white">{stats.new}</p>
            <p className="text-[9px] uppercase tracking-[0.2em] text-[#444] mt-2">Awaiting Review</p>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="p-6 bg-[#000] border border-[#111] shadow-xl border-l-yellow-500 border-l-2"
          >
            <div className="flex justify-between items-start mb-4">
              <Clock className="text-yellow-500" size={16} />
              <span className="text-[10px] uppercase tracking-widest text-yellow-500 font-bold">Pending</span>
            </div>
            <p className="text-3xl font-serif text-white">{stats.pending}</p>
            <p className="text-[9px] uppercase tracking-[0.2em] text-[#444] mt-2">Work In Progress</p>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="p-6 bg-[#000] border border-[#111] shadow-xl border-l-green-500 border-l-2"
          >
            <div className="flex justify-between items-start mb-4">
              <CheckCircle className="text-green-500" size={16} />
              <span className="text-[10px] uppercase tracking-widest text-green-500 font-bold">Done</span>
            </div>
            <p className="text-3xl font-serif text-white">{stats.completed}</p>
            <p className="text-[9px] uppercase tracking-[0.2em] text-[#444] mt-2">Success Stories</p>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="p-6 bg-[#000] border border-[#111] shadow-xl border-l-red-500 border-l-2"
          >
            <div className="flex justify-between items-start mb-4">
              <XCircle className="text-red-500" size={16} />
              <span className="text-[10px] uppercase tracking-widest text-red-500 font-bold">Declined</span>
            </div>
            <p className="text-3xl font-serif text-white">{stats.rejected}</p>
            <p className="text-[9px] uppercase tracking-[0.2em] text-[#444] mt-2">Rejected Inquiry</p>
          </motion.div>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
          <div className="relative w-full md:w-96 group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#444] group-focus-within:text-[#c5a059] transition-colors" size={16} />
            <input 
              type="text" 
              placeholder="Search page..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#111] border border-[#222] pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-[#c5a059] transition-colors text-white placeholder-[#333] italic font-light"
            />
          </div>
          
          <div className="flex items-center gap-4 text-sm w-full md:w-auto justify-between md:justify-end">
            <button 
              onClick={() => fetchLeads()}
              className="text-[10px] uppercase tracking-widest text-[#666] hover:text-[#c5a059] transition-all border border-[#222] px-4 py-2 hover:border-[#c5a059]/50 flex items-center gap-2"
            >
              <div className={loading ? "animate-spin" : ""}>
                <RefreshCw size={14} />
              </div>
              Refresh
            </button>
            <label className="text-[#555] text-[10px] uppercase font-bold tracking-[0.2em] ml-4">Rows per page</label>
            <div className="relative group">
              <select 
                value={pageSize} 
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="appearance-none bg-[#111] border border-[#222] px-6 py-2 pr-10 text-white focus:outline-none focus:border-[#c5a059] hover:border-[#444] transition-colors cursor-pointer rounded-none text-xs font-mono"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#444] pointer-events-none group-hover:text-[#c5a059] transition-colors" />
            </div>
          </div>
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="border border-[#111] bg-[#000] overflow-x-auto shadow-2xl"
        >
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#111] bg-[#050505]">
                <th className="p-4 text-[10px] uppercase tracking-[0.2em] text-[#444] font-bold">Date</th>
                <th className="p-4 text-[10px] uppercase tracking-[0.2em] text-[#444] font-bold">Client Name</th>
                <th className="p-4 text-[10px] uppercase tracking-[0.2em] text-[#444] font-bold">Business</th>
                <th className="p-4 text-[10px] uppercase tracking-[0.2em] text-[#444] font-bold">Email</th>
                <th className="p-4 text-[10px] uppercase tracking-[0.2em] text-[#444] font-bold">Status</th>
                <th className="p-4 text-[10px] uppercase tracking-[0.2em] text-[#444] font-bold text-right">Inquiry</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-20 text-center">
                    <div className="flex flex-col items-center gap-4">
                      <div className="w-10 h-10 border-2 border-[#111] border-t-[#c5a059] rounded-full animate-spin"></div>
                      <span className="text-[#444] text-[10px] uppercase tracking-widest animate-pulse">Retrieving Leads</span>
                    </div>
                  </td>
                </tr>
              ) : filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-20 text-center text-[#444] italic font-light">No leads were found matching your query.</td>
                </tr>
              ) : (
                filteredLeads.map((lead, index) => (
                  <motion.tr 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: index * 0.05 }}
                    key={lead.id} 
                    className="border-b border-[#0a0a0a] hover:bg-[#080808] transition-all group"
                  >
                    <td className="p-4 text-xs font-mono text-[#555]">
                      {lead.createdAt ? format(new Date(lead.createdAt), 'dd.MM.yyyy') : '--'}
                    </td>
                    <td className="p-4 text-sm font-medium text-[#e0e0e0] group-hover:text-[#c5a059] transition-colors">{lead.fullName}</td>
                    <td className="p-4 text-sm text-[#888] italic font-light">{lead.businessName || '-'}</td>
                    <td className="p-4 text-sm text-[#666] font-light">{lead.email}</td>
                    <td className="p-4 text-xs">
                      <span className={`px-2 py-1 border text-[9px] uppercase tracking-widest font-bold ${getStatusColor(lead.status || 'new')}`}>
                        {lead.status || 'new'}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <button 
                        onClick={() => setSelectedLead(lead)}
                        className="text-[#333] hover:text-[#c5a059] transition-all p-2 transform hover:scale-110"
                      >
                        <Maximize2 size={16} />
                      </button>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </motion.div>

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
      <AnimatePresence>
        {selectedLead && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedLead(null)}
              className="absolute inset-0 bg-black/90 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-[#050505] border border-[#111] w-full max-w-4xl max-h-[90vh] flex flex-col shadow-[0_40px_80px_rgba(0,0,0,1)] rounded-sm overflow-hidden"
            >
              <div className="p-8 border-b border-[#111] flex justify-between items-start bg-[#000]">
                <div>
                  <h2 className="text-3xl font-serif text-white tracking-tight leading-none mb-2">{selectedLead.fullName}</h2>
                  <p className="text-[#c5a059] text-[10px] uppercase tracking-[0.3em] font-medium">{selectedLead.businessName || 'Independent Client'}</p>
                </div>
                <button 
                  onClick={() => setSelectedLead(null)}
                  className="p-3 text-[#444] hover:text-white transition-all bg-[#080808] border border-[#111] hover:border-[#333]"
                >
                  <X size={20} />
                </button>
              </div>
              
              <div className="p-8 overflow-y-auto w-full custom-scrollbar">
                <div className="grid md:grid-cols-3 gap-12">
                  <div className="md:col-span-1 space-y-10">
                    <section>
                      <h3 className="text-[10px] uppercase tracking-[0.2em] text-[#444] mb-4 font-bold border-b border-[#111] pb-2">Status</h3>
                      <div className="flex flex-col gap-3">
                         <div className={`p-4 border text-center transition-all ${getStatusColor(selectedLead.status || 'new')}`}>
                           <p className="text-[10px] uppercase tracking-[0.3em] font-black">{selectedLead.status || 'New Inquiry'}</p>
                         </div>
                         
                         <div className="grid grid-cols-1 gap-2 mt-2">
                           {(!selectedLead.status || selectedLead.status === 'new') && (
                             <div className="flex gap-2">
                               <button 
                                 onClick={() => updateLeadStatus(selectedLead.id, 'rejected')}
                                 className="flex-1 px-4 py-2 bg-red-500/10 border border-red-500/30 text-red-500 text-[9px] uppercase font-bold tracking-widest hover:bg-red-500 hover:text-black transition-all"
                               >
                                 Reject
                               </button>
                               <button 
                                 onClick={() => updateLeadStatus(selectedLead.id, 'pending')}
                                 className="flex-1 px-4 py-2 bg-yellow-500/10 border border-yellow-500/30 text-yellow-500 text-[9px] uppercase font-bold tracking-widest hover:bg-yellow-500 hover:text-black transition-all"
                               >
                                 Confirm Order
                               </button>
                             </div>
                           )}

                           {selectedLead.status === 'pending' && (
                             <button 
                               onClick={() => updateLeadStatus(selectedLead.id, 'completed')}
                               className="w-full px-4 py-3 bg-green-500 text-black text-[9px] uppercase font-black tracking-[0.2em] hover:bg-white transition-all shadow-lg"
                             >
                               Mark as Job Completed
                             </button>
                           )}

                           {(selectedLead.status === 'completed' || selectedLead.status === 'rejected') && (
                             <button 
                               onClick={() => updateLeadStatus(selectedLead.id, 'new')}
                               className="w-full px-4 py-2 bg-[#111] border border-[#222] text-[#666] text-[9px] uppercase font-bold tracking-widest hover:text-white transition-all"
                             >
                               Move back to Inquiry
                             </button>
                           )}
                         </div>
                      </div>
                    </section>

                    <section>
                      <h3 className="text-[10px] uppercase tracking-[0.2em] text-[#444] mb-4 font-bold border-b border-[#111] pb-2">Communication</h3>
                      <div className="space-y-4">
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-1">Email Address</p>
                          <p className="text-sm text-[#e0e0e0] font-mono">{selectedLead.email}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-1">Phone Number</p>
                          <p className="text-sm text-[#e0e0e0]">{selectedLead.countryCode} {selectedLead.phoneNumber}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-1">Preferred Method</p>
                          <p className="text-sm text-[#c5a059] font-medium uppercase tracking-wider">{selectedLead.preferredContactMethod}</p>
                        </div>
                      </div>
                    </section>

                    <section>
                      <h3 className="text-[10px] uppercase tracking-[0.2em] text-[#444] mb-4 font-bold border-b border-[#111] pb-2">Project Terms</h3>
                      <div className="space-y-4">
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-1">Budget Range</p>
                          <p className="text-sm text-white font-serif">{selectedLead.budget}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-1">Launch Date</p>
                          <p className="text-sm text-white">{selectedLead.launchDate}</p>
                        </div>
                        <div className={`p-4 ${selectedLead.agreeDeposit ? 'bg-[#c5a059]/5 border border-[#c5a059]/20' : 'bg-red-500/5 border border-red-500/20'}`}>
                          <p className={`text-[10px] uppercase tracking-widest font-bold ${selectedLead.agreeDeposit ? 'text-[#c5a059]' : 'text-red-500'}`}>
                            {selectedLead.agreeDeposit ? "Deposit Agreed ✓" : "Deposit Not Agreed ✗"}
                          </p>
                        </div>
                      </div>
                    </section>
                  </div>

                  <div className="md:col-span-2 space-y-10">
                    <section>
                      <h3 className="text-[10px] uppercase tracking-[0.2em] text-[#444] mb-4 font-bold border-b border-[#111] pb-2">Business Overview</h3>
                      <div className="space-y-6">
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-2 font-medium italic">What they do</p>
                          <p className="text-sm text-[#e0e0e0] leading-relaxed font-light">{selectedLead.whatDoesBusinessDo}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-2 font-medium italic">Target Audience</p>
                          <p className="text-sm text-[#e0e0e0] leading-relaxed font-light">{selectedLead.targetAudience}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-2 font-medium italic">Unique Value Proposition</p>
                          <p className="text-sm text-[#e0e0e0] leading-relaxed font-light">{selectedLead.uniqueAboutBusiness}</p>
                        </div>
                      </div>
                    </section>

                    <section>
                      <h3 className="text-[10px] uppercase tracking-[0.2em] text-[#444] mb-4 font-bold border-b border-[#111] pb-2">Requirements & Assets</h3>
                      <div className="grid grid-cols-2 gap-8">
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-3">Project Features</p>
                          <div className="flex flex-wrap gap-2">
                            {selectedLead.projectFeatures?.map((f: string) => (
                              <span key={f} className="px-2 py-1 bg-[#111] border border-[#222] text-[9px] uppercase tracking-widest text-[#888]">{f}</span>
                            ))}
                          </div>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-3">Style Preferences</p>
                          <div className="flex flex-wrap gap-2">
                            {selectedLead.stylePreferences?.map((s: string) => (
                              <span key={s} className="px-2 py-1 bg-[#c5a059]/10 border border-[#c5a059]/30 text-[9px] uppercase tracking-widest text-[#c5a059]">{s}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                      
                      {selectedLead.logoFile && (
                        <div className="mt-8 pt-8 border-t border-[#111]">
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-4">Branding Asset</p>
                          <div className="flex items-center gap-6">
                            {selectedLead.logoFile.startsWith('data:image/') ? (
                              <div className="p-4 bg-[#111] border border-[#222] inline-block">
                                <img src={selectedLead.logoFile} alt="Logo asset" className="max-h-32 opacity-80 hover:opacity-100 transition-opacity" />
                              </div>
                            ) : (
                              <div className="p-6 bg-[#111] border border-[#222] text-center w-full">
                                <a 
                                  href={selectedLead.logoFile} 
                                  download={selectedLead.logoFileName || 'asset'} 
                                  className="text-[#c5a059] text-[10px] uppercase tracking-[0.2em] hover:text-white transition-colors"
                                >
                                  Download Project Asset: {selectedLead.logoFileName || 'Click here'}
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </section>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
