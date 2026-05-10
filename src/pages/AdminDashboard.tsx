import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, Search, X, Maximize2, LogOut, ChevronDown, RefreshCw, BarChart3, Clock, CheckCircle, XCircle, Mail, Printer } from 'lucide-react';
import { auth, db } from '../lib/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { Skeleton } from '../components/Skeleton';
import { 
  collection, 
  query, 
  getDocs, 
  doc, 
  updateDoc, 
  orderBy, 
  limit, 
  startAfter, 
  where,
  getDoc,
  getCountFromServer,
  Timestamp,
  QueryDocumentSnapshot,
  DocumentData,
  QueryConstraint,
  serverTimestamp
} from 'firebase/firestore';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export default function AdminDashboard() {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>({ total: 0, new: 0, pending: 0, completed: 0, rejected: 0 });
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [internalNotes, setInternalNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [totalPages, setTotalPages] = useState(1);
  const [totalLeads, setTotalLeads] = useState(0);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [firstVisible, setFirstVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  const [error, setError] = useState<string | null>(null);

  const navigate = useNavigate();

  useEffect(() => {
    if (selectedLead) {
      if (!selectedLead.status || selectedLead.status === 'new') {
        // Auto-mark as pending when viewing a new lead
        updateLeadStatus(selectedLead.id, 'pending');
      }
      setInternalNotes(selectedLead.internalNotes || '');
    } else {
      setInternalNotes('');
    }
  }, [selectedLead?.id]); // Only trigger on ID change

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        navigate('/admin/login');
      } else {
        // Verify admin status
        const adminRef = doc(db, 'admins', user.email || '');
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists() && user.email !== 'kwamuisrael@gmail.com') {
          await signOut(auth);
          navigate('/admin/login');
        }
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  const fetchStats = async () => {
    try {
      const coll = collection(db, 'leads');
      const totalCount = await getCountFromServer(coll);
      
      const qNew = query(coll, where('status', '==', 'new'));
      const newCount = await getCountFromServer(qNew);

      const qPending = query(coll, where('status', '==', 'pending'));
      const pendingCount = await getCountFromServer(qPending);

      const qCompleted = query(coll, where('status', '==', 'completed'));
      const completedCount = await getCountFromServer(qCompleted);

      const qRejected = query(coll, where('status', '==', 'rejected'));
      const rejectedCount = await getCountFromServer(qRejected);

      setStats({
        total: totalCount.data().count,
        new: newCount.data().count,
        pending: pendingCount.data().count,
        completed: completedCount.data().count,
        rejected: rejectedCount.data().count,
      });
      setError(null);
    } catch (err: any) {
      console.error("Failed to fetch stats", err);
      setError("Failed to sync statistics. Check your connection or permissions.");
    }
  };

  const fetchLeads = useCallback(async (isNext = false) => {
    setLoading(true);
    setError(null);
    const path = 'leads';
    try {
      let constraints: QueryConstraint[] = [];
      
      if (statusFilter !== 'all') {
        constraints.push(where('status', '==', statusFilter));
      }

      constraints.push(orderBy('createdAt', 'desc'));

      // Total count for pagination
      const totalCol = collection(db, path);
      const totalCount = await getCountFromServer(totalCol);
      const count = totalCount.data().count;
      setTotalLeads(count);
      setTotalPages(Math.ceil(count / pageSize));

      if (isNext && lastVisible) {
        constraints.push(startAfter(lastVisible));
      }
      
      const q = query(collection(db, path), ...constraints, limit(pageSize));
      const querySnapshot = await getDocs(q);
      
      const fetchedLeads = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt instanceof Timestamp ? doc.data().createdAt.toDate().toISOString() : doc.data().createdAt
      }));

      setLeads(fetchedLeads);
      if (querySnapshot.docs.length > 0) {
        setLastVisible(querySnapshot.docs[querySnapshot.docs.length - 1]);
        setFirstVisible(querySnapshot.docs[0]);
      }
      setHasNext(querySnapshot.docs.length === pageSize);
      
      fetchStats();
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to fetch leads.");
    } finally {
      setLoading(false);
    }
  }, [pageSize, lastVisible]); // lastVisible needed for proper next page logic if called externally

  useEffect(() => {
    fetchLeads();
  }, [pageSize, statusFilter]); // Re-fetch on filter change

  const fetchNextPage = () => {
    if (hasNext) {
      setPage(prev => prev + 1);
      fetchLeads(true);
    }
  };

  const fetchPrevPage = () => {
    if (page > 1) {
      setPage(prev => prev - 1);
      // For simplicity in Firestore without library: reset to first page or just fetch again
      // Real pagination back is harder, usually we store previous snapshots
      fetchLeads(); // Reload first page or just fetch
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/admin/login');
  };

  const updateLeadStatus = async (docId: string, status: string) => {
    const path = `leads/${docId}`;
    try {
      const leadRef = doc(db, 'leads', docId);
      await updateDoc(leadRef, {
        status,
        updatedAt: serverTimestamp()
      });

      // Refresh data
      fetchLeads();
      if (selectedLead && selectedLead.id === docId) {
        setSelectedLead({ ...selectedLead, status });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleExportCSV = () => {
    const headers = ['Date', 'Name', 'Email', 'Business', 'Phone', 'Status', 'Budget', 'Purpose'];
    const rows = leads.map(l => [
      l.createdAt ? format(new Date(l.createdAt), 'yyyy-MM-dd') : '',
      l.fullName || '',
      l.email || '',
      l.businessName || '',
      `${l.countryCode || ''} ${l.phoneNumber || ''}`,
      l.status || 'new',
      l.budget || '',
      (l.projectPurpose || []).join(', ')
    ]);

    let csvContent = "data:text/csv;charset=utf-8," 
      + headers.join(",") + "\n"
      + rows.map(e => e.map(cell => `"${(cell || '').toString().replace(/"/g, '""')}"`).join(",")).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `leads_export_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const saveInternalNotes = async () => {
    if (!selectedLead) return;
    setSavingNotes(true);
    try {
      const leadRef = doc(db, 'leads', selectedLead.id);
      await updateDoc(leadRef, {
        internalNotes: internalNotes,
        updatedAt: serverTimestamp()
      });
      
      // Update local state
      setLeads(prev => prev.map(l => l.id === selectedLead.id ? { ...l, internalNotes } : l));
      setSelectedLead({ ...selectedLead, internalNotes });
      alert("Notes saved successfully.");
    } catch (err) {
      console.error("Failed to save notes", err);
    } finally {
      setSavingNotes(false);
    }
  };

  const handleDeleteLead = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this inquiry? This action cannot be undone.")) return;
    try {
      const { deleteDoc } = await import('firebase/firestore');
      await deleteDoc(doc(db, 'leads', id));
      fetchLeads();
      if (selectedLead?.id === id) setSelectedLead(null);
    } catch (err) {
      console.error("Failed to delete lead", err);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("Copied to clipboard: " + text);
  };

  const handleReplyEmail = () => {
    if (!selectedLead) return;
    const subject = encodeURIComponent(`Project Inquiry Follow-up - ${selectedLead.businessName || selectedLead.fullName}`);
    const body = encodeURIComponent(`Hello ${selectedLead.fullName},\n\nThank you for reaching out to us regarding your project inquiry. We've reviewed your brief and would love to discuss further...\n\nBest regards,\nAdmin Team`);
    window.location.href = `mailto:${selectedLead.email}?subject=${subject}&body=${body}`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'text-yellow-500 border-yellow-500/20 bg-yellow-500/5';
      case 'completed': return 'text-green-500 border-green-500/20 bg-green-500/5';
      case 'rejected': return 'text-red-500 border-red-500/20 bg-red-500/5';
      default: return 'text-[#c5a059] border-[#c5a059]/20 bg-[#c5a059]/5';
    }
  };

  // Filtered leads from the current page
  const filteredLeads = leads.filter(l => 
    (l.fullName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (l.businessName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (l.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (l.phoneNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (l.budget || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (l.projectPurpose || []).some((p: string) => p.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-[#050505] text-[#e0e0e0] font-sans">
      <header className="border-b border-[#111] bg-[#000] p-6 sticky top-0 z-40 backdrop-blur-md bg-black/80">
        <div className="max-w-7xl mx-auto flex justify-between items-center w-full">
          <div>
            <h1 className="text-xl font-serif font-bold text-white tracking-tight">Admin <span className="text-[#c5a059]">Dashboard.</span></h1>
            <p className="text-[#555] text-[10px] uppercase tracking-[0.2em] mt-1 font-black italic">Lead Management Intelligence</p>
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
        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 text-red-500 text-[10px] uppercase tracking-widest font-black flex justify-between items-center">
            <span>{error}</span>
            <button onClick={() => fetchLeads()} className="underline hover:text-white">Retry</button>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-10">
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-6 bg-[#000] border border-[#111] shadow-xl"
          >
            <div className="flex justify-between items-start mb-4">
              <BarChart3 className="text-[#666]" size={16} />
              <span className="text-[10px] uppercase tracking-widest text-[#444] font-black">Total</span>
            </div>
            {loading ? <Skeleton className="h-9 w-16 mb-2" /> : <p className="text-3xl font-serif font-bold text-white">{stats.total}</p>}
            <p className="text-[9px] uppercase tracking-[0.2em] text-[#444] mt-2 font-bold whitespace-nowrap">All Inquiries</p>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="p-6 bg-[#000] border border-[#111] shadow-xl border-l-[#c5a059] border-l-2"
          >
            <div className="flex justify-between items-start mb-4">
              <RefreshCw className="text-[#c5a059]" size={16} />
              <span className="text-[10px] uppercase tracking-widest text-[#c5a059] font-black">New</span>
            </div>
            {loading ? <Skeleton className="h-9 w-16 mb-2" /> : <p className="text-3xl font-serif font-bold text-white">{stats.new}</p>}
            <p className="text-[9px] uppercase tracking-[0.2em] text-[#444] mt-2 font-bold whitespace-nowrap">Awaiting Review</p>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="p-6 bg-[#000] border border-[#111] shadow-xl border-l-yellow-500 border-l-2"
          >
            <div className="flex justify-between items-start mb-4">
              <Clock className="text-yellow-500" size={16} />
              <span className="text-[10px] uppercase tracking-widest text-yellow-500 font-black">Pending</span>
            </div>
            {loading ? <Skeleton className="h-9 w-16 mb-2" /> : <p className="text-3xl font-serif font-bold text-white">{stats.pending}</p>}
            <p className="text-[9px] uppercase tracking-[0.2em] text-[#444] mt-2 font-bold whitespace-nowrap">Work In Progress</p>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="p-6 bg-[#000] border border-[#111] shadow-xl border-l-green-500 border-l-2"
          >
            <div className="flex justify-between items-start mb-4">
              <CheckCircle className="text-green-500" size={16} />
              <span className="text-[10px] uppercase tracking-widest text-green-500 font-black">Done</span>
            </div>
            {loading ? <Skeleton className="h-9 w-16 mb-2" /> : <p className="text-3xl font-serif font-bold text-white">{stats.completed}</p>}
            <p className="text-[9px] uppercase tracking-[0.2em] text-[#444] mt-2 font-bold whitespace-nowrap">Success Stories</p>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="p-6 bg-[#000] border border-[#111] shadow-xl border-l-red-500 border-l-2"
          >
            <div className="flex justify-between items-start mb-4">
              <XCircle className="text-red-500" size={16} />
              <span className="text-[10px] uppercase tracking-widest text-red-500 font-black">Declined</span>
            </div>
            {loading ? <Skeleton className="h-9 w-16 mb-2" /> : <p className="text-3xl font-serif font-bold text-white">{stats.rejected}</p>}
            <p className="text-[9px] uppercase tracking-[0.2em] text-[#444] mt-2 font-bold whitespace-nowrap">Rejected Inquiry</p>
          </motion.div>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-6">
          <div className="relative w-full md:w-96 group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#444] group-focus-within:text-[#c5a059] transition-colors" size={16} />
            <input 
              type="text" 
              placeholder="Search leads..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#111] border border-[#222] pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-[#c5a059] transition-colors text-white placeholder-[#333] italic font-light"
            />
          </div>
          
          <div className="flex flex-wrap items-center gap-4 text-sm w-full md:w-auto justify-between md:justify-end">
            <div className="flex items-center gap-4">
              <button 
                onClick={handleExportCSV}
                className="text-[10px] uppercase tracking-widest text-[#c5a059] hover:text-white transition-all border border-[#c5a059]/30 px-3 md:px-4 py-2 hover:border-[#c5a059]/50 flex items-center gap-2"
              >
                <Printer size={14} />
                <span className="hidden xs:inline">Export</span>
              </button>
              <button 
                onClick={() => fetchLeads()}
                className="text-[10px] uppercase tracking-widest text-[#666] hover:text-[#c5a059] transition-all border border-[#222] px-3 md:px-4 py-2 hover:border-[#c5a059]/50 flex items-center gap-2"
              >
                <div className={loading ? "animate-spin" : ""}>
                  <RefreshCw size={14} />
                </div>
                <span className="hidden xs:inline">Refresh</span>
              </button>
            </div>
            
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <label className="text-[#555] text-[10px] uppercase font-bold tracking-[0.2em] hidden sm:inline">Filter</label>
                <div className="relative group">
                  <select 
                    value={statusFilter} 
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="appearance-none bg-[#111] border border-[#222] px-4 md:px-6 py-2 pr-10 text-white focus:outline-none focus:border-[#c5a059] hover:border-[#444] transition-colors cursor-pointer rounded-none text-xs font-mono"
                  >
                    <option value="all">All</option>
                    <option value="new">New</option>
                    <option value="pending">Pending</option>
                    <option value="completed">Completed</option>
                    <option value="rejected">Rejected</option>
                  </select>
                  <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#444] pointer-events-none group-hover:text-[#c5a059] transition-colors" />
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-2">
                <label className="text-[#555] text-[10px] uppercase font-bold tracking-[0.2em]">Rows</label>
                <div className="relative group">
                  <select 
                    value={pageSize} 
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="appearance-none bg-[#111] border border-[#222] px-4 py-2 pr-10 text-white focus:outline-none focus:border-[#c5a059] hover:border-[#444] transition-colors cursor-pointer rounded-none text-xs font-mono"
                  >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                  <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#444] pointer-events-none group-hover:text-[#c5a059] transition-colors" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="border border-[#111] bg-[#000] overflow-x-auto shadow-2xl"
        >
          <table className="w-full text-left border-collapse min-w-[900px]">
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
                [...Array(pageSize)].map((_, i) => (
                  <tr key={i} className="border-b border-[#0a0a0a]">
                    <td className="p-4"><Skeleton className="h-4 w-20" /></td>
                    <td className="p-4"><Skeleton className="h-4 w-32" /></td>
                    <td className="p-4"><Skeleton className="h-4 w-24" /></td>
                    <td className="p-4"><Skeleton className="h-4 w-40" /></td>
                    <td className="p-4"><Skeleton className="h-5 w-16" /></td>
                    <td className="p-4 text-right"><Skeleton className="h-5 w-5 ml-auto" /></td>
                  </tr>
                ))
              ) : filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-20 text-center text-[#444] italic font-light">No leads were found matching your query.</td>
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
                      <div className="flex justify-end gap-2">
                        <button 
                          onClick={() => {
                            setSelectedLead(lead);
                            const subject = encodeURIComponent(`Project Inquiry Follow-up - ${lead.businessName || lead.fullName}`);
                            const body = encodeURIComponent(`Hello ${lead.fullName},\n\nThank you for reaching out to us regarding your project inquiry. We've reviewed your brief and would love to discuss further...\n\nBest regards,\nAdmin Team`);
                            window.location.href = `mailto:${lead.email}?subject=${subject}&body=${body}`;
                          }}
                          className="text-[#333] hover:text-[#c5a059] transition-all p-2 transform hover:scale-110"
                          title="Quick Reply"
                        >
                          <Mail size={16} />
                        </button>
                        <button 
                          onClick={() => setSelectedLead(lead)}
                          className="text-[#333] hover:text-[#c5a059] transition-all p-2 transform hover:scale-110"
                          title="View Details"
                        >
                          <Maximize2 size={16} />
                        </button>
                        <button 
                          onClick={() => handleDeleteLead(lead.id)}
                          className="text-[#333] hover:text-red-500 transition-all p-2 transform hover:scale-110"
                          title="Delete"
                        >
                          <XCircle size={16} />
                        </button>
                      </div>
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
              className="relative bg-[#050505] border border-[#111] w-full max-w-4xl max-h-[90vh] flex flex-col shadow-[0_40px_80px_rgba(0,0,0,1)] rounded-sm overflow-hidden print-container"
              ref={printRef}
            >
              <div className="p-4 md:p-8 border-b border-[#111] flex justify-between items-start bg-[#000]">
                <div className="max-w-[70%]">
                  <h2 className="text-xl md:text-3xl font-serif font-bold text-white tracking-tight leading-tight mb-1 md:mb-2 truncate">{selectedLead.fullName}</h2>
                  <p className="text-[#c5a059] text-[9px] md:text-[10px] uppercase tracking-[0.2em] md:tracking-[0.3em] font-black truncate">{selectedLead.businessName || 'Independent Client'}</p>
                </div>
                <div className="flex gap-1 md:gap-2 no-print">
                  <button 
                    onClick={handlePrint}
                    className="p-2 md:p-3 text-[#444] hover:text-[#c5a059] transition-all bg-[#080808] border border-[#111] hover:border-[#c5a059]/30"
                    title="Print Inquiry"
                  >
                    <Printer size={16} className="md:w-[18px] md:h-[18px]" />
                  </button>
                  <button 
                    onClick={handleReplyEmail}
                    className="p-2 md:p-3 text-[#444] hover:text-[#c5a059] transition-all bg-[#080808] border border-[#111] hover:border-[#c5a059]/30"
                    title="Reply via Email"
                  >
                    <Mail size={16} className="md:w-[18px] md:h-[18px]" />
                  </button>
                  <button 
                    onClick={() => setSelectedLead(null)}
                    className="p-2 md:p-3 text-[#444] hover:text-white transition-all bg-[#080808] border border-[#111] hover:border-[#333]"
                  >
                    <X size={18} className="md:w-5 md:h-5" />
                  </button>
                </div>
              </div>
              
              <div className="p-4 md:p-8 overflow-y-auto w-full custom-scrollbar">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
                  <div className="space-y-10">
                    <section className="no-print">
                      <h3 className="text-[10px] uppercase tracking-[0.2em] text-[#444] mb-4 font-black border-b border-[#111] pb-2">Status</h3>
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
                      <h3 className="text-[10px] uppercase tracking-[0.2em] text-[#444] mb-4 font-black border-b border-[#111] pb-2">Communication</h3>
                      <div className="space-y-4">
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-1">Email Address</p>
                          <div className="flex items-center gap-2 group/email cursor-pointer" onClick={() => copyToClipboard(selectedLead.email)}>
                            <p className="text-sm text-[#e0e0e0] font-mono group-hover/email:text-[#c5a059] transition-colors">{selectedLead.email}</p>
                            <span className="text-[8px] text-[#444] uppercase tracking-tighter opacity-0 group-hover/email:opacity-100 transition-opacity">Copy</span>
                          </div>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-1">Phone Number</p>
                          <p className="text-sm text-[#e0e0e0] cursor-pointer hover:text-[#c5a059] transition-colors" onClick={() => copyToClipboard(`${selectedLead.countryCode} ${selectedLead.phoneNumber}`)}>{selectedLead.countryCode} {selectedLead.phoneNumber}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-1">Preferred Method</p>
                          <p className="text-sm text-[#c5a059] font-medium uppercase tracking-wider">{selectedLead.preferredContactMethod}</p>
                        </div>
                      </div>
                    </section>

                    <section>
                      <h3 className="text-[10px] uppercase tracking-[0.2em] text-[#444] mb-4 font-black border-b border-[#111] pb-2">Project Terms</h3>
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
                      <h3 className="text-[10px] uppercase tracking-[0.2em] text-[#444] mb-4 font-black border-b border-[#111] pb-2">Business Overview</h3>
                      <div className="space-y-6">
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-2 font-black italic">What they do</p>
                          <p className="text-sm text-[#e0e0e0] leading-relaxed font-medium">{selectedLead.whatDoesBusinessDo}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-2 font-black italic">Target Audience</p>
                          <p className="text-sm text-[#e0e0e0] leading-relaxed font-medium">{selectedLead.targetAudience}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-[#666] mb-2 font-black italic">Unique Value Proposition</p>
                          <p className="text-sm text-[#e0e0e0] leading-relaxed font-medium">{selectedLead.uniqueAboutBusiness}</p>
                        </div>
                      </div>
                    </section>

                    <section>
                      <h3 className="text-[10px] uppercase tracking-[0.2em] text-[#444] mb-4 font-black border-b border-[#111] pb-2">Requirements & Assets</h3>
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

                    <section className="no-print mt-10 pt-10 border-t border-[#111]">
                      <h3 className="text-[10px] uppercase tracking-[0.2em] text-[#444] mb-4 font-black">Internal Admin Notes</h3>
                      <div className="space-y-4">
                        <textarea 
                          value={internalNotes}
                          onChange={(e) => setInternalNotes(e.target.value)}
                          placeholder="Write sensitive internal details, estimates, or status log here..."
                          className="w-full bg-[#0a0a0a] border border-[#111] p-4 text-sm text-[#e0e0e0] min-h-[150px] focus:outline-none focus:border-[#c5a059]/50 transition-colors placeholder-[#333] font-light"
                        />
                        <button 
                          onClick={saveInternalNotes}
                          disabled={savingNotes}
                          className="px-6 py-3 bg-[#c5a059] text-black text-[10px] uppercase font-bold tracking-widest hover:bg-white transition-all disabled:opacity-50 flex items-center gap-2"
                        >
                          {savingNotes ? (
                            <>
                              <div className="w-3 h-3 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
                              Saving...
                            </>
                          ) : 'Save Internal Notes'}
                        </button>
                      </div>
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
