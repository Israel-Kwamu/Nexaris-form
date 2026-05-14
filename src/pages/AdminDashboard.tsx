import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, Search, X, Maximize2, LogOut, ChevronDown, RefreshCw, BarChart3, Clock, CheckCircle, XCircle, Mail, Printer, Trash2, CheckCircle2 as CheckIcon, AlertCircle, Copy, Sun, Moon, Star, Tag } from 'lucide-react';
import { auth, db } from '../lib/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { Skeleton } from '../components/Skeleton';
import { useTheme } from '../context/ThemeContext';
import { Logo } from '../components/Logo';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';
import { 
  collection, 
  query, 
  getDocs, 
  doc, 
  updateDoc, 
  deleteDoc,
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
  serverTimestamp,
  onSnapshot,
  writeBatch,
  setDoc
} from 'firebase/firestore';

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

export default function AdminDashboard() {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>({ total: 0, new: 0, pending: 0, completed: 0, rejected: 0 });
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [chartData, setChartData] = useState<any[]>([]);
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('date-desc');
  const [internalNotes, setInternalNotes] = useState('');
  const [newTag, setNewTag] = useState('');
  const [starredOnly, setStarredOnly] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [admins, setAdmins] = useState<any[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [isAddingAdmin, setIsAddingAdmin] = useState(false);
  const [totalPages, setTotalPages] = useState(1);
  const { theme, toggleTheme } = useTheme();
  const [totalLeads, setTotalLeads] = useState(0);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [firstVisible, setFirstVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const navigate = useNavigate();

  useEffect(() => {
    if (selectedLead) {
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
        const isSuperAdmin = user.email === 'kwamuisrael@gmail.com' || user.uid === 'zHm5D5UXpEfGSYWm8F1MtSiNm0t2';
        if (isSuperAdmin) return; // Super admin always allowed

        if (!user.emailVerified) {
          await signOut(auth);
          navigate('/admin/login');
          return;
        }

        // Verify admin status
        const adminRef = doc(db, 'admins', user.email || '');
        const adminSnap = await getDoc(adminRef);
        
        if (!adminSnap.exists()) {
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
      handleFirestoreError(err, OperationType.GET, 'leads');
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
      handleFirestoreError(err, OperationType.LIST, path);
    } finally {
      setLoading(false);
    }
  }, [pageSize, lastVisible]); // lastVisible needed for proper next page logic if called externally

  useEffect(() => {
    if (auth.currentUser) {
      fetchLeads();
    }
  }, [pageSize, statusFilter, auth.currentUser]); // Re-fetch on filter change or if user ready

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

  useEffect(() => {
    if (!auth.currentUser) return;
    
    // Real-time synchronization of stats and chart data
    const qLeads = query(collection(db, 'leads'), orderBy('createdAt', 'desc'), limit(100));
    const unsubscribe = onSnapshot(qLeads, (snapshot) => {
      // Calculate Stats
      const allLeads = snapshot.docs.map(d => ({ ...d.data(), createdAt: (d.data().createdAt as Timestamp)?.toDate() }));
      const total = allLeads.length;
      const counts = allLeads.reduce((acc: any, curr: any) => {
        acc[curr.status || 'new'] = (acc[curr.status || 'new'] || 0) + 1;
        return acc;
      }, { new: 0, pending: 0, completed: 0, rejected: 0 });
      
      setStats({
        total,
        new: counts.new,
        pending: counts.pending,
        completed: counts.completed,
        rejected: counts.rejected
      });

      // Calculate Daily Leads Chart (Last 14 days)
      const dailyDataMap: Record<string, number> = {};
      const today = new Date();
      for (let i = 13; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        dailyDataMap[format(d, 'MMM dd')] = 0;
      }

      allLeads.forEach(lead => {
        if (lead.createdAt) {
          const day = format(lead.createdAt, 'MMM dd');
          if (dailyDataMap[day] !== undefined) {
            dailyDataMap[day]++;
          }
        }
      });

      setChartData(Object.entries(dailyDataMap).map(([day, count]) => ({ day, count })));
    }, (err) => {
      console.error("Stats sync error:", err);
      handleFirestoreError(err, OperationType.LIST, 'leads');
    });

    return () => unsubscribe();
  }, [auth.currentUser]);

  const updateLeadStatus = async (docId: string, status: string) => {
    const path = `leads/${docId}`;
    try {
      const leadRef = doc(db, 'leads', docId);
      const activity = {
        action: `Status changed to ${status}`,
        timestamp: new Date().toISOString(),
        actor: auth.currentUser?.email || 'System'
      };

      const leadSnap = await getDoc(leadRef);
      const activities = leadSnap.exists() ? (leadSnap.data().activities || []) : [];

      await updateDoc(leadRef, {
        status,
        updatedAt: serverTimestamp(),
        activities: [activity, ...activities].slice(0, 50) // Keep last 50 activities
      });

      // No need to manually refresh leads if onSnapshot is used (but fetchLeads is manual for pagination)
      if (selectedLead && selectedLead.id === docId) {
        setSelectedLead({ ...selectedLead, status, activities: [activity, ...activities] });
      }
      fetchLeads();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleBatchUpdateStatus = async (status: string) => {
    if (selectedIds.size === 0) return;
    setIsBatchProcessing(true);
    try {
      const batch = writeBatch(db);
      const activity = {
        action: `Batch Status changed to ${status}`,
        timestamp: new Date().toISOString(),
        actor: auth.currentUser?.email || 'Admin'
      };

      for (const id of Array.from(selectedIds)) {
        const ref = doc(db, 'leads', id as string);
        // Log individual activity in history
        const leadSnap = await getDoc(ref);
        const activities = leadSnap.exists() ? (leadSnap.data()?.activities || []) : [];
        
        batch.update(ref, { 
          status, 
          updatedAt: serverTimestamp(),
          activities: [activity, ...activities].slice(0, 50)
        });
      }
      await batch.commit();
      setSelectedIds(new Set());
      fetchLeads();
      alert(`Updated ${selectedIds.size} leads to ${status}`);
    } catch (err) {
      console.error("Batch update failed", err);
    } finally {
      setIsBatchProcessing(false);
    }
  };

  const handleBatchDelete = async () => {
    if (selectedIds.size === 0) return;
    const confirmDelete = window.confirm(`Are you sure you want to delete ${selectedIds.size} selected inquiries?`);
    if (!confirmDelete) return;
    
    setIsBatchProcessing(true);
    const idsToDelete = Array.from(selectedIds);
    try {
      const batch = writeBatch(db);
      for (const id of idsToDelete) {
        batch.delete(doc(db, 'leads', id as string));
      }
      await batch.commit();
      
      // Update local state by removing deleted IDs
      setLeads(prev => prev.filter(l => !idsToDelete.includes(l.id)));
      setSelectedIds(new Set());
      fetchStats();
      alert(`Deleted ${idsToDelete.length} inquiries.`);
    } catch (err: any) {
      console.error("Batch delete failed", err);
      alert("Batch delete failed: " + (err.message || "Insufficient permissions"));
    } finally {
      setIsBatchProcessing(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredLeads.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredLeads.map(l => l.id)));
    }
  };

  const toggleSelectLead = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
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
    console.log(`[Nexaris Admin] Requesting delete for lead: ${id}`);
    const confirmDelete = window.confirm("Are you sure you want to delete this inquiry? This action cannot be undone.");
    if (!confirmDelete) {
      console.log("[Nexaris Admin] Delete cancelled by user");
      return;
    }
    
    try {
      await deleteDoc(doc(db, 'leads', id));
      
      // Update local state immediately
      setLeads(prev => prev.filter(l => l.id !== id));
      if (selectedLead?.id === id) setSelectedLead(null);
      fetchStats(); // Update stats
    } catch (err: any) {
      console.error("[Nexaris Admin] Failed to delete lead", err);
      alert("Failed to delete: " + (err.message || "Insufficient permissions"));
    }
  };

  const deleteActivity = async (leadId: string, activityIndex: number) => {
    const confirmDelete = window.confirm("Are you sure you want to delete this activity record?");
    if (!confirmDelete) return;
    
    try {
      const leadRef = doc(db, 'leads', leadId);
      const leadSnap = await getDoc(leadRef);
      if (!leadSnap.exists()) return;
      
      const currentActivities = leadSnap.data().activities || [];
      const updatedActivities = currentActivities.filter((_: any, index: number) => index !== activityIndex);
      
      await updateDoc(leadRef, {
        activities: updatedActivities,
        updatedAt: serverTimestamp()
      });
      
      setSelectedLead(prev => (prev && prev.id === leadId) ? { ...prev, activities: updatedActivities } : prev);
      setLeads(prev => prev.map(l => l.id === leadId ? { ...l, activities: updatedActivities, updatedAt: new Date().toISOString() } : l));
    } catch (err: any) {
      console.error("Failed to delete activity", err);
      alert("Failed to delete activity: " + (err.message || "Insufficient permissions"));
    }
  };

  const clearActivities = async (leadId: string) => {
    console.log(`[Nexaris Admin] Requesting clear history for lead: ${leadId}`);
    const confirmClear = window.confirm("Are you sure you want to clear the entire interaction history for this lead?");
    if (!confirmClear) {
      console.log("[Nexaris Admin] Clear history cancelled by user");
      return;
    }
    
    try {
      const leadRef = doc(db, 'leads', leadId);
      const activity = {
        action: `Cleared interaction history`,
        timestamp: new Date().toISOString(),
        actor: auth.currentUser?.email || 'Nexaris Labs Admin'
      };
      
      await updateDoc(leadRef, {
        activities: [activity],
        updatedAt: serverTimestamp()
      });

      setSelectedLead(prev => (prev && prev.id === leadId) ? { ...prev, activities: [activity] } : prev);
      setLeads(prev => prev.map(l => l.id === leadId ? { ...l, activities: [activity], updatedAt: new Date().toISOString() } : l));
    } catch (err: any) {
      console.error("[Nexaris Admin] Failed to clear activities", err);
      alert("Failed to clear history: " + (err.message || "Insufficient permissions"));
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("Copied to clipboard: " + text);
  };

  const handleReplyEmail = (overrideLead?: any) => {
    // Prevent the default event from being treated as a lead object
    let targetLead = overrideLead;
    if (!overrideLead || (overrideLead.nativeEvent && overrideLead.target)) {
      targetLead = selectedLead;
    }
    
    if (!targetLead || !targetLead.email) {
      alert("No email address found for this lead.");
      return;
    }
    
    const subject = encodeURIComponent(`Project Inquiry Follow-up - ${targetLead.businessName || targetLead.fullName}`);
    const body = encodeURIComponent(`Hello ${targetLead.fullName},\n\nThank you for reaching out to us regarding your project inquiry. We've reviewed your brief and would love to discuss further...\n\nBest regards,\nAdmin Team`);
    
    // Open email client immediately to avoid async blocks
    window.location.href = `mailto:${targetLead.email}?subject=${subject}&body=${body}`;

    // Log activity asynchronously
    (async () => {
      try {
        if (targetLead.id) {
          const leadRef = doc(db, 'leads', targetLead.id);
          const activity = {
            action: `Initiated Email Reply`,
            timestamp: new Date().toISOString(),
            actor: auth.currentUser?.email || 'Admin'
          };
          
          const leadSnap = await getDoc(leadRef);
          const activities = leadSnap.exists() ? (leadSnap.data()?.activities || []) : [];
          
          // Move to pending if still new
          const currentStatus = targetLead.status || 'new';
          const newStatus = currentStatus === 'new' ? 'pending' : currentStatus;
          
          await updateDoc(leadRef, {
            status: newStatus,
            activities: [activity, ...activities].slice(0, 50)
          });
          
          // Update local states
          if (selectedLead && selectedLead.id === targetLead.id) {
            setSelectedLead(prev => prev ? { ...prev, status: newStatus, activities: [activity, ...activities].slice(0, 50) } : null);
          }
          setLeads(prev => prev.map(l => l.id === targetLead.id ? { ...l, status: newStatus, activities: [activity, ...activities].slice(0, 50) } : l));
        }
      } catch (err) {
        console.error("Failed to log reply action", err);
      }
    })();
  };

  const toggleStar = async (lead: any) => {
    try {
      const leadRef = doc(db, 'leads', lead.id);
      const isStarred = !lead.isStarred;
      const activity = {
        action: isStarred ? 'Pinned to High Priority' : 'Removed from Priority',
        timestamp: new Date().toISOString(),
        actor: auth.currentUser?.email || 'Admin'
      };

      const activities = lead.activities || [];
      await updateDoc(leadRef, {
        isStarred,
        activities: [activity, ...activities].slice(0, 50)
      });

      // Update local state
      setLeads(prev => prev.map(l => l.id === lead.id ? { ...l, isStarred, activities: [activity, ...activities] } : l));
      if (selectedLead && selectedLead.id === lead.id) {
        setSelectedLead({ ...selectedLead, isStarred, activities: [activity, ...activities] });
      }
    } catch (err) {
      console.error("Failed to toggle star", err);
    }
  };

  useEffect(() => {
    if (!showTeamModal || !auth.currentUser) return;

    const q = query(collection(db, 'admins'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setAdmins(snapshot.docs.map(d => ({ email: d.id, ...d.data() })));
    }, (err) => {
      console.error("Failed to fetch admins", err);
      handleFirestoreError(err, OperationType.LIST, 'admins');
    });

    return () => unsubscribe();
  }, [showTeamModal, auth.currentUser]);

  const handleAddAdmin = async () => {
    if (!newAdminEmail.trim() || !newAdminEmail.includes('@')) {
      alert("Please enter a valid email address.");
      return;
    }
    
    setIsAddingAdmin(true);
    try {
      const email = newAdminEmail.trim().toLowerCase();
      // Ensure we use the email as the document ID for the security rules to work
      await setDoc(doc(db, 'admins', email), {
        email: email,
        createdAt: serverTimestamp(),
        addedBy: auth.currentUser?.email,
        role: 'admin'
      });
      
      setNewAdminEmail('');
      alert(`Success! ${email} has been added as an admin. IMPORTANT: They must verify their email address before they can log in.`);
    } catch (err: any) {
      console.error("Failed to add admin", err);
      alert("Failed to add admin: " + (err.message || "Insufficient permissions"));
    } finally {
      setIsAddingAdmin(false);
    }
  };

  const handleRemoveAdmin = async (email: string) => {
    if (email === 'kwamuisrael@gmail.com') {
      alert("The primary owner cannot be removed.");
      return;
    }
    if (!window.confirm(`Are you sure you want to remove ${email} from the admin team?`)) return;
    
    try {
      await deleteDoc(doc(db, 'admins', email));
    } catch (err: any) {
      alert("Failed to remove: " + err.message);
    }
  };

  const handleAddTag = async () => {
    if (!selectedLead || !newTag.trim()) return;
    const tag = newTag.trim();
    if ((selectedLead.tags || []).includes(tag)) return;

    try {
      const leadRef = doc(db, 'leads', selectedLead.id);
      const tags = [...(selectedLead.tags || []), tag];
      const activity = {
        action: `Added tag: ${tag}`,
        timestamp: new Date().toISOString(),
        actor: auth.currentUser?.email || 'Admin'
      };

      const activities = selectedLead.activities || [];
      await updateDoc(leadRef, {
        tags,
        activities: [activity, ...activities].slice(0, 50)
      });

      setNewTag('');
      setSelectedLead({ ...selectedLead, tags, activities: [activity, ...activities] });
      setLeads(prev => prev.map(l => l.id === selectedLead.id ? { ...l, tags, activities: [activity, ...activities] } : l));
    } catch (err) {
      console.error("Failed to add tag", err);
    }
  };

  const handleRemoveTag = async (tagToRemove: string) => {
    if (!selectedLead) return;
    try {
      const leadRef = doc(db, 'leads', selectedLead.id);
      const tags = (selectedLead.tags || []).filter((t: string) => t !== tagToRemove);
      const activity = {
        action: `Removed tag: ${tagToRemove}`,
        timestamp: new Date().toISOString(),
        actor: auth.currentUser?.email || 'Admin'
      };

      const activities = selectedLead.activities || [];
      await updateDoc(leadRef, {
        tags,
        activities: [activity, ...activities].slice(0, 50)
      });

      setSelectedLead({ ...selectedLead, tags, activities: [activity, ...activities] });
      setLeads(prev => prev.map(l => l.id === selectedLead.id ? { ...l, tags, activities: [activity, ...activities] } : l));
    } catch (err) {
      console.error("Failed to remove tag", err);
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

  const getPriority = (budget: any) => {
    if (!budget || typeof budget !== 'string') return { label: 'Low', color: 'text-gray-500', value: 1 };
    if (budget.includes('1.5M+')) return { label: 'Elite', color: 'text-purple-500', value: 4 };
    if (budget.includes('700k – ₦1.5M')) return { label: 'High', color: 'text-orange-500', value: 3 };
    if (budget.includes('300k – ₦700k')) return { label: 'Med', color: 'text-blue-500', value: 2 };
    return { label: 'Low', color: 'text-gray-500', value: 1 };
  };

  const getBudgetValue = (budget: any) => {
    if (!budget || typeof budget !== 'string') return 0;
    if (budget.includes('1.5M+')) return 1500000;
    if (budget.includes('700k – ₦1.5M')) return 700000;
    if (budget.includes('300k – ₦700k')) return 300000;
    if (budget.includes('100k – ₦300k')) return 100000;
    return 0;
  };

  // Filtered and sorted leads
  const processedLeads = leads
    .filter(l => {
      const matchesSearch = (l.fullName || '').toLowerCase().includes((searchTerm || '').toLowerCase()) ||
        (l.businessName || '').toLowerCase().includes((searchTerm || '').toLowerCase()) ||
        (l.email || '').toLowerCase().includes((searchTerm || '').toLowerCase()) ||
        (l.phoneNumber || '').toLowerCase().includes((searchTerm || '').toLowerCase()) ||
        (l.budget || '').toLowerCase().includes((searchTerm || '').toLowerCase());
      
      const priority = getPriority(l.budget).label.toLowerCase();
      const matchesPriority = priorityFilter === 'all' || priority === priorityFilter.toLowerCase();
      
      const matchesStarred = !starredOnly || l.isStarred;
      
      return matchesSearch && matchesPriority && matchesStarred;
    })
    .sort((a, b) => {
      if (sortBy === 'date-desc') return b.createdAt > a.createdAt ? 1 : -1;
      if (sortBy === 'date-asc') return a.createdAt > b.createdAt ? 1 : -1;
      if (sortBy === 'budget-desc') return getBudgetValue(b.budget) - getBudgetValue(a.budget);
      if (sortBy === 'budget-asc') return getBudgetValue(a.budget) - getBudgetValue(b.budget);
      if (sortBy === 'priority-desc') return getPriority(b.budget).value - getPriority(a.budget).value;
      return 0;
    });

  const filteredLeads = processedLeads;

  return (
    <div className={`min-h-screen transition-colors duration-500 font-sans ${theme === 'dark' ? 'bg-[#050505] text-[#e0e0e0]' : 'bg-[#fcfcfa] text-[#1a1a1a]'}`}>
      <header className={`border-b transition-colors duration-500 py-3 md:py-4 px-4 sm:px-6 md:p-6 sticky top-0 z-40 backdrop-blur-md ${theme === 'dark' ? 'border-[#111] bg-black/80' : 'border-[#e0e0e0] bg-white/80'}`}>
        <div className="max-w-[1600px] mx-auto flex justify-between items-center w-full">
          <div className="flex items-center gap-2 sm:gap-3">
            <Logo theme={theme} className="scale-[0.65] sm:scale-75 md:scale-100 origin-left" />
            <div className={`h-6 w-[1px] ${theme === 'dark' ? 'bg-[#222]' : 'bg-[#eee]'} hidden xs:block mx-1`}></div>
            <div className={`hidden sm:flex flex-col ${theme === 'dark' ? 'text-[#444]' : 'text-[#bbb]'}`}>
              <span className="text-[8px] font-black uppercase tracking-widest leading-none">Security</span>
              <span className="text-[8px] font-black uppercase tracking-widest leading-none mt-1">Status: Active</span>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-4 md:gap-6">
            <div className="hidden lg:flex items-center gap-4 border-r pr-6 border-[#222]">
              <div className="flex flex-col items-end">
                <span className={`text-[8px] uppercase tracking-widest font-bold mb-0.5 ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>System Clock</span>
                <span className={`text-[10px] font-mono font-bold ${theme === 'dark' ? 'text-white' : 'text-black'}`}>{format(currentTime, 'HH:mm:ss')}</span>
              </div>
            </div>
            <button 
              onClick={() => setShowTeamModal(true)}
              className={`flex items-center gap-2 text-[9px] sm:text-[10px] uppercase tracking-widest font-black transition-all border px-3 py-1.5 sm:px-4 sm:py-2 ${theme === 'dark' ? 'text-[#666] border-[#222] hover:text-[#c5a059] hover:border-[#c5a059]/30' : 'text-[#999] border-[#eee] hover:text-[#c5a059] hover:border-[#c5a059]/30'}`}
            >
              Team
            </button>
            <button 
              onClick={toggleTheme}
              className={`p-1.5 sm:p-2 transition-all border rounded-md ${theme === 'dark' ? 'border-[#222] text-[#666] hover:text-[#c5a059]' : 'border-[#eee] text-[#999] hover:text-[#c5a059]'}`}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <button 
              onClick={handleLogout} 
              className={`flex items-center gap-2 text-[9px] md:text-[10px] uppercase tracking-widest font-black transition-all border px-3 py-1.5 sm:px-5 sm:py-2 ${theme === 'dark' ? 'text-red-900/50 border-red-900/20 hover:text-red-500 hover:border-red-500/30' : 'text-red-400 border-red-100/50 hover:text-red-500 hover:border-red-500/30'}`}
            >
              <LogOut size={12} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>
      
      <main className="p-4 sm:p-6 lg:p-8 xl:p-12 max-w-[1600px] mx-auto transition-all">
        <header className="flex flex-col lg:flex-row items-start lg:items-center justify-between mb-8 md:mb-12 gap-6 md:gap-8">
          <div className="text-left w-full lg:w-auto">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 mb-2">
               <h1 className={`text-3xl sm:text-4xl md:text-5xl font-light tracking-[0.2em] ${theme === 'dark' ? 'text-white' : 'text-black'}`}>Nexaris HQ.</h1>
               <div className="px-2 py-0.5 bg-[#c5a059]/10 border border-[#c5a059]/30 text-[#c5a059] text-[8px] uppercase tracking-widest font-black">Admin HQ</div>
            </div>
            <p className={`text-[9px] uppercase tracking-[0.4em] font-black italic ${theme === 'dark' ? 'text-[#444]' : 'text-[#bbb]'}`}>Operating as {auth.currentUser?.email || 'Authorized User'}</p>
          </div>
          <div className="flex items-center gap-3 sm:gap-4 w-full sm:w-auto overflow-x-auto no-scrollbar pb-2 sm:pb-0">
             <div className={`flex-1 sm:flex-none border p-3 sm:p-4 flex flex-col items-start sm:items-end min-w-[120px] ${theme === 'dark' ? 'bg-[#000] border-[#111]' : 'bg-white border-[#eee]'}`}>
                <span className={`text-[8px] uppercase tracking-widest font-bold mb-1 ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>System Clock</span>
                <span className={`text-[10px] font-mono font-bold whitespace-nowrap ${theme === 'dark' ? 'text-white' : 'text-black'}`}>{format(currentTime, 'HH:mm:ss')}</span>
             </div>
             <div className={`flex-1 sm:flex-none border p-3 sm:p-4 flex flex-col items-start sm:items-end min-w-[120px] ${theme === 'dark' ? 'bg-[#000] border-[#111]' : 'bg-white border-[#eee]'}`}>
                <span className={`text-[8px] uppercase tracking-widest font-bold mb-1 ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Region</span>
                <span className={`text-[10px] font-mono font-bold whitespace-nowrap ${theme === 'dark' ? 'text-white' : 'text-black'}`}>EMEA-01</span>
             </div>
             <div className={`flex-1 sm:flex-none border p-3 sm:p-4 flex flex-col items-start sm:items-end min-w-[120px] ${theme === 'dark' ? 'bg-[#000] border-[#111]' : 'bg-white border-[#eee]'}`}>
                <span className={`text-[8px] uppercase tracking-widest font-bold mb-1 ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Session</span>
                <span className={`text-[10px] font-mono font-bold whitespace-nowrap text-green-500`}>ENCRYPTED</span>
             </div>
          </div>
        </header>

        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 text-red-500 text-[10px] uppercase tracking-widest font-black flex justify-between items-center">
            <span>{error}</span>
            <button onClick={() => fetchLeads()} className="underline hover:text-white">Retry</button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 md:gap-6 mb-8 md:mb-10">
          <motion.div 
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`md:col-span-2 lg:col-span-4 border transition-all p-6 sm:p-8 shadow-2xl min-h-[300px] sm:min-h-[350px] flex flex-col relative overflow-hidden group ${theme === 'dark' ? 'bg-[#000] border-[#111]' : 'bg-white border-[#eee]'}`}
          >
            <div className="absolute right-0 bottom-0 opacity-5 sm:opacity-5 pointer-events-none translate-x-1/4 translate-y-1/4 scale-150 grayscale group-hover:grayscale-0 transition-all duration-700">
               <Logo theme={theme} className="w-48 h-48 sm:w-64 sm:h-64" />
            </div>
            <div className="flex justify-between items-center mb-8 sm:mb-10 relative z-10">
              <div>
                <h3 className="text-[10px] uppercase tracking-[0.2em] text-[#c5a059] font-black">Inquiry Volume</h3>
                <p className={`text-[9px] uppercase tracking-widest mt-1 ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Last 14 Days Analysis</p>
              </div>
              <BarChart3 size={18} className={theme === 'dark' ? "text-[#111]" : "text-[#f5f5f5]"} />
            </div>
            <div className="flex-1 w-full relative z-10 min-h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <defs>
                    <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#c5a059" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#c5a059" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? "#222" : "#f0f0f0"} vertical={false} />
                  <XAxis 
                    dataKey="day" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: theme === 'dark' ? '#444' : '#bbb', fontSize: 10, fontWeight: 700 }}
                    dy={10}
                    hide={window.innerWidth < 640}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: theme === 'dark' ? '#444' : '#bbb', fontSize: 10, fontWeight: 700 }}
                  />
                  <Tooltip 
                    contentStyle={{ backgroundColor: theme === 'dark' ? '#111' : '#fff', border: theme === 'dark' ? '1px solid #222' : '1px solid #eee', fontSize: '10px', color: theme === 'dark' ? '#fff' : '#000', textTransform: 'uppercase' }}
                    cursor={{ fill: theme === 'dark' ? 'rgba(197, 160, 89, 0.05)' : 'rgba(197, 160, 89, 0.02)' }}
                  />
                  <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                    {chartData.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill="url(#barGradient)" stroke="#c5a059" strokeWidth={1} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          <div className="md:col-span-2 lg:col-span-2 grid grid-cols-2 gap-4">
            {/* Project Type Breakdown */}
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`col-span-2 p-5 sm:p-6 border shadow-xl ${theme === 'dark' ? 'bg-[#000] border-[#111]' : 'bg-white border-[#eee]'}`}
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className={`text-[10px] uppercase tracking-[0.2em] font-black ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Project Mix</h3>
                <BarChart3 size={14} className={theme === 'dark' ? "text-[#222]" : "text-[#eee]"} />
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-6">
                {[
                  { label: 'E-commerce', color: 'bg-[#c5a059]' },
                  { label: 'Business', color: theme === 'dark' ? 'bg-white' : 'bg-black' },
                  { label: 'Portfolio', color: theme === 'dark' ? 'bg-[#333]' : 'bg-[#bbb]' },
                  { label: 'Booking', color: 'bg-[#666]' }
                ].map((type) => {
                  const count = leads.filter(l => {
                    const purposes = Array.isArray(l.projectPurpose) ? l.projectPurpose : [];
                    return purposes.includes(type.label) || purposes.includes(`${type.label} Website`);
                  }).length;
                  const percent = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                  return (
                    <div key={type.label} className="flex flex-col gap-1.5">
                       <div className="flex items-center gap-2">
                         <div className={`w-1.5 h-1.5 rounded-full ${type.color}`} />
                         <span className={`text-[8px] sm:text-[9px] uppercase tracking-widest font-bold truncate ${theme === 'dark' ? 'text-[#555]' : 'text-[#999]'}`}>{type.label}</span>
                       </div>
                       <p className={`text-lg sm:text-xl font-serif font-bold leading-none ${theme === 'dark' ? 'text-white' : 'text-black'}`}>{percent}%</p>
                    </div>
                  );
                })}
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-5 sm:p-6 border shadow-xl flex flex-col justify-between ${theme === 'dark' ? 'bg-[#000] border-[#111]' : 'bg-white border-[#eee]'}`}
            >
              <div className="flex justify-between items-start">
                <BarChart3 className={theme === 'dark' ? "text-[#222]" : "text-[#eee]"} size={16} />
                <span className={`text-[10px] uppercase tracking-widest font-black ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Total</span>
              </div>
              <div className="mt-4">
                {loading ? <Skeleton className="h-7 w-16 mb-2" theme={theme} /> : <p className={`text-2xl sm:text-3xl md:text-4xl font-serif font-bold tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-black'}`}>{stats.total}</p>}
                <p className={`text-[9px] uppercase tracking-[0.2em] mt-2 font-bold whitespace-nowrap truncate ${theme === 'dark' ? 'text-[#444]' : 'text-[#bbb]'}`}>Leads Captured</p>
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className={`p-5 sm:p-6 border shadow-xl border-l-[#c5a059] border-l-2 flex flex-col justify-between ${theme === 'dark' ? 'bg-[#000] border-[#111]' : 'bg-white border-[#eee]'}`}
            >
              <div className="flex justify-between items-start">
                <RefreshCw className="text-[#c5a059]/30" size={16} />
                <span className="text-[10px] uppercase tracking-widest text-[#c5a059] font-black">New</span>
              </div>
              <div className="mt-4">
                {loading ? <Skeleton className="h-7 w-16 mb-2" theme={theme} /> : <p className={`text-2xl sm:text-3xl md:text-4xl font-serif font-bold tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-black'}`}>{stats.new}</p>}
                <p className={`text-[9px] uppercase tracking-[0.2em] mt-2 font-bold whitespace-nowrap truncate ${theme === 'dark' ? 'text-[#444]' : 'text-[#bbb]'}`}>Unread Items</p>
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className={`p-5 sm:p-6 border shadow-xl border-l-yellow-600/50 border-l-2 flex flex-col justify-between ${theme === 'dark' ? 'bg-[#000] border-[#111]' : 'bg-white border-[#eee]'}`}
            >
              <div className="flex justify-between items-start">
                <Clock className="text-yellow-600/30" size={16} />
                <span className="text-[10px] uppercase tracking-widest text-yellow-600 font-black">Active</span>
              </div>
              <div className="mt-4">
                {loading ? <Skeleton className="h-7 w-16 mb-2" theme={theme} /> : <p className={`text-2xl sm:text-3xl md:text-4xl font-serif font-bold tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-black'}`}>{stats.pending}</p>}
                <p className={`text-[9px] uppercase tracking-[0.2em] mt-2 font-bold whitespace-nowrap truncate ${theme === 'dark' ? 'text-[#444]' : 'text-[#bbb]'}`}>In Progress</p>
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className={`p-5 sm:p-6 border shadow-xl border-l-green-600/50 border-l-2 flex flex-col justify-between ${theme === 'dark' ? 'bg-[#000] border-[#111]' : 'bg-white border-[#eee]'}`}
            >
              <div className="flex justify-between items-start">
                <CheckCircle className="text-green-600/30" size={16} />
                <span className="text-[10px] uppercase tracking-widest text-green-600 font-black">Closed</span>
              </div>
              <div className="mt-4">
                {loading ? <Skeleton className="h-7 w-16 mb-2" theme={theme} /> : <p className={`text-2xl sm:text-3xl md:text-4xl font-serif font-bold tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-black'}`}>{stats.completed}</p>}
                <p className={`text-[9px] uppercase tracking-[0.2em] mt-2 font-bold whitespace-nowrap truncate ${theme === 'dark' ? 'text-[#444]' : 'text-[#bbb]'}`}>Fulfilled</p>
              </div>
            </motion.div>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row justify-between items-center mb-8 gap-6 relative">
          <AnimatePresence>
            {selectedIds.size > 0 && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="absolute -top-20 md:-top-16 left-0 right-0 bg-[#c5a059] p-3 flex flex-wrap items-center justify-between gap-3 z-30 shadow-[0_10px_40px_rgba(197,160,89,0.4)]"
              >
                <div className="flex items-center gap-4 ml-2">
                  <CheckIcon size={16} className="text-black" />
                  <span className="text-black text-[10px] uppercase font-black tracking-widest">{selectedIds.size} Selected</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button 
                    onClick={() => handleBatchUpdateStatus('pending')}
                    disabled={isBatchProcessing}
                    className="px-3 sm:px-4 py-2 bg-black text-white text-[9px] uppercase font-bold tracking-widest hover:bg-white hover:text-black transition-all"
                  >
                    Confirm Order
                  </button>
                  <button 
                    onClick={() => handleBatchUpdateStatus('completed')}
                    disabled={isBatchProcessing}
                    className="px-3 sm:px-4 py-2 bg-white text-black text-[9px] uppercase font-bold tracking-widest hover:bg-black hover:text-white transition-all"
                  >
                    Complete
                  </button>
                  <button 
                    onClick={handleBatchDelete}
                    disabled={isBatchProcessing}
                    className="px-3 sm:px-4 py-2 bg-red-800 text-white text-[9px] uppercase font-bold tracking-widest hover:bg-red-600 transition-all border border-red-900"
                  >
                    Delete Selected
                  </button>
                  <button onClick={() => setSelectedIds(new Set())} className="p-2 text-black hover:bg-black hover:text-white transition-all ml-1">
                    <X size={14} />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-col md:flex-row items-center gap-4 w-full lg:max-w-4xl">
            <div className="relative w-full md:w-80 lg:w-96 group">
              <Search className={`absolute left-3 top-1/2 -translate-y-1/2 transition-colors ${theme === 'dark' ? 'text-[#444] group-focus-within:text-[#c5a059]' : 'text-[#bbb] group-focus-within:text-[#c5a059]'}`} size={16} />
              <input 
                type="text" 
                placeholder="Search by name, email, or purpose..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className={`w-full transition-all border pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-[#c5a059] placeholder-[#333] font-light ${theme === 'dark' ? 'bg-[#111] border-[#222] text-white' : 'bg-white border-[#eee] text-black'}`}
              />
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              <div className="relative group flex-1 md:w-32">
                <select 
                  value={statusFilter} 
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className={`w-full appearance-none transition-all border px-4 py-3 pr-10 focus:outline-none focus:border-[#c5a059] cursor-pointer text-[10px] font-mono uppercase tracking-widest ${theme === 'dark' ? 'bg-[#111] border-[#222] text-white hover:border-[#444]' : 'bg-white border-[#eee] text-black hover:border-[#ddd]'}`}
                >
                  <option value="all">Status</option>
                  <option value="new">New</option>
                  <option value="pending">Pending</option>
                  <option value="completed">Completed</option>
                  <option value="rejected">Rejected</option>
                </select>
                <ChevronDown size={12} className={`absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${theme === 'dark' ? 'text-[#444] group-hover:text-[#c5a059]' : 'text-[#bbb] group-hover:text-[#c5a059]'}`} />
              </div>

              <div className="relative group flex-1 md:w-32">
                <select 
                  value={priorityFilter} 
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className={`w-full appearance-none transition-all border px-4 py-3 pr-10 focus:outline-none focus:border-[#c5a059] cursor-pointer text-[10px] font-mono uppercase tracking-widest ${theme === 'dark' ? 'bg-[#111] border-[#222] text-white hover:border-[#444]' : 'bg-white border-[#eee] text-black hover:border-[#ddd]'}`}
                >
                  <option value="all">Priority</option>
                  <option value="low">Low</option>
                  <option value="med">Med</option>
                  <option value="high">High</option>
                  <option value="elite">Elite</option>
                </select>
                <ChevronDown size={12} className={`absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${theme === 'dark' ? 'text-[#444] group-hover:text-[#c5a059]' : 'text-[#bbb] group-hover:text-[#c5a059]'}`} />
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-3 w-full lg:w-auto justify-end">
            <button 
              onClick={handleExportCSV}
              className="flex-1 sm:flex-none text-[9px] uppercase tracking-widest text-[#c5a059] hover:text-white transition-all border border-[#c5a059]/30 px-4 py-3 hover:border-[#c5a059]/50 flex items-center gap-2 justify-center min-w-[90px]"
            >
              <Printer size={12} />
              <span>Export</span>
            </button>
            <button 
              onClick={() => setStarredOnly(!starredOnly)}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-3 border transition-all text-[9px] uppercase tracking-widest font-black min-w-[90px] ${starredOnly ? 'bg-[#c5a059] border-[#c5a059] text-black' : (theme === 'dark' ? 'bg-[#111] border-[#222] text-[#666] hover:border-[#444]' : 'bg-white border-[#eee] text-[#999] hover:border-[#ddd]')}`}
            >
              <Star size={10} fill={starredOnly ? "currentColor" : "none"} />
              <span>Starred</span>
            </button>
            <button 
              onClick={() => fetchLeads()}
              className="flex-1 sm:flex-none text-[9px] uppercase tracking-widest text-[#666] hover:text-[#c5a059] transition-all border border-[#222] px-4 py-3 hover:border-[#c5a059]/50 flex items-center gap-2 justify-center"
            >
              <div className={loading ? "animate-spin" : ""}>
                <RefreshCw size={12} />
              </div>
              <span className="hidden xs:inline">Sync</span>
            </button>
          </div>
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="border border-[#111] bg-[#000] overflow-hidden shadow-2xl relative"
        >
          {/* Mobile Leads View */}
          <div className="md:hidden divide-y divide-[#111]">
            {loading ? (
              [...Array(3)].map((_, i) => (
                <div key={i} className="p-4 space-y-3">
                  <Skeleton className="h-4 w-1/2" theme={theme} />
                  <Skeleton className="h-8 w-full" theme={theme} />
                </div>
              ))
            ) : filteredLeads.length === 0 ? (
              <div className="p-10 text-center text-[#444] italic font-light">No leads found.</div>
            ) : (
              filteredLeads.map((lead) => (
                <div 
                  key={lead.id} 
                  className={`p-4 transition-all ${selectedIds.has(lead.id) ? 'bg-[#c5a059]/5' : ''}`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-3">
                      <div 
                        onClick={() => toggleSelectLead(lead.id)}
                        className={`w-4 h-4 border cursor-pointer flex items-center justify-center transition-colors ${selectedIds.has(lead.id) ? 'bg-[#c5a059] border-[#c5a059]' : 'border-[#222]'}`}
                      >
                        {selectedIds.has(lead.id) && <CheckIcon size={10} className="text-black" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className={`text-sm font-bold ${theme === 'dark' ? 'text-white' : 'text-black'}`}>{lead.fullName}</p>
                          <button onClick={() => toggleStar(lead)} className={`${theme === 'dark' ? 'text-[#333]' : 'text-[#bbb]'} hover:text-[#c5a059] transition-colors`}>
                            <Star size={14} fill={lead.isStarred ? "#c5a059" : "none"} className={lead.isStarred ? "text-[#c5a059]" : ""} />
                          </button>
                        </div>
                        <p className={`text-[10px] uppercase tracking-widest ${theme === 'dark' ? 'text-[#555]' : 'text-[#999]'}`}>{lead.businessName || 'Independent'}</p>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 border text-[8px] uppercase tracking-widest font-black ${getStatusColor(lead.status || 'new')}`}>
                      {lead.status || 'new'}
                    </span>
                  </div>
                  
                  <div className={`flex items-center justify-between mt-4 pb-2 border-b ${theme === 'dark' ? 'border-[#111]/50' : 'border-[#eee]'}`}>
                    <p className={`text-[10px] font-mono ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>{lead.createdAt ? format(new Date(lead.createdAt), 'dd MMM yyyy') : '--'}</p>
                    <p className={`text-[10px] font-black uppercase tracking-widest ${getPriority(lead.budget).color}`}>
                      {getPriority(lead.budget).label}
                    </p>
                  </div>

                  <div className="flex justify-end gap-1 mt-3">
                    <button onClick={(e) => { e.stopPropagation(); handleReplyEmail(lead); }} className={`p-2 transition-colors ${theme === 'dark' ? 'text-[#333] hover:text-[#c5a059]' : 'text-[#bbb] hover:text-[#c5a059]'}`}><Mail size={16} /></button>
                    <button onClick={(e) => { e.stopPropagation(); setSelectedLead(lead); }} className={`p-2 transition-colors ${theme === 'dark' ? 'text-[#333] hover:text-[#c5a059]' : 'text-[#bbb] hover:text-[#c5a059]'}`}><Maximize2 size={16} /></button>
                    <button onClick={(e) => { e.stopPropagation(); handleDeleteLead(lead.id); }} className={`p-2 transition-colors ${theme === 'dark' ? 'text-[#333] hover:text-red-500' : 'text-[#bbb] hover:text-red-500'}`} title="Delete Inquiry"><Trash2 size={16} /></button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Leads View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className={`border-b ${theme === 'dark' ? 'border-[#111] bg-[#050505]' : 'border-[#eee] bg-[#fafafa]'}`}>
                <th className="p-4 w-12">
                  <div 
                    onClick={toggleSelectAll}
                    className={`w-4 h-4 border cursor-pointer flex items-center justify-center transition-colors ${selectedIds.size === filteredLeads.length && filteredLeads.length > 0 ? 'bg-[#c5a059] border-[#c5a059]' : theme === 'dark' ? 'border-[#222] hover:border-[#444]' : 'border-[#eee] hover:border-[#ccc]'}`}
                  >
                    {selectedIds.size === filteredLeads.length && filteredLeads.length > 0 && <CheckIcon size={10} className="text-black" />}
                  </div>
                </th>
                <th className={`p-4 text-[10px] uppercase tracking-[0.2em] font-bold ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Date</th>
                <th className={`p-4 text-[10px] uppercase tracking-[0.2em] font-bold ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Client Name</th>
                <th className={`p-4 text-[10px] uppercase tracking-[0.2em] font-bold ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Business</th>
                <th className={`p-4 text-[10px] uppercase tracking-[0.2em] font-bold ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Email</th>
                <th className={`p-4 text-[10px] uppercase tracking-[0.2em] font-bold ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Priority</th>
                <th className={`p-4 text-[10px] uppercase tracking-[0.2em] font-bold ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Status</th>
                <th className={`p-4 text-[10px] uppercase tracking-[0.2em] font-bold text-right ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Inquiry</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(pageSize)].map((_, i) => (
                  <tr key={i} className="border-b border-[#0a0a0a]">
                    <td className="p-4"><Skeleton className="h-4 w-20" theme={theme} /></td>
                    <td className="p-4"><Skeleton className="h-4 w-32" theme={theme} /></td>
                    <td className="p-4"><Skeleton className="h-4 w-24" theme={theme} /></td>
                    <td className="p-4"><Skeleton className="h-4 w-40" theme={theme} /></td>
                    <td className="p-4"><Skeleton className="h-5 w-16" theme={theme} /></td>
                    <td className="p-4 text-right"><Skeleton className="h-5 w-5 ml-auto" theme={theme} /></td>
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
                    className={`border-b transition-all group ${theme === 'dark' ? 'border-[#111] hover:bg-[#080808]' : 'border-[#eee] hover:bg-black/[0.02]'} ${selectedIds.has(lead.id) ? 'bg-[#c5a059]/5 border-l-2 border-l-[#c5a059]' : ''}`}
                  >
                    <td className="p-4">
                      <div 
                        onClick={() => toggleSelectLead(lead.id)}
                        className={`w-4 h-4 border cursor-pointer flex items-center justify-center transition-colors ${selectedIds.has(lead.id) ? 'bg-[#c5a059] border-[#c5a059]' : 'border-[#222] group-hover:border-[#444]'}`}
                      >
                        {selectedIds.has(lead.id) && <CheckIcon size={10} className="text-black" />}
                      </div>
                    </td>
                    <td className={`p-4 text-xs font-mono ${theme === 'dark' ? 'text-[#555]' : 'text-[#999]'}`}>
                      {lead.createdAt ? format(new Date(lead.createdAt), 'dd.MM.yyyy') : '--'}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-3 group/name">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleStar(lead);
                          }}
                          className={`${lead.isStarred ? 'text-[#c5a059]' : 'text-[#222] group-hover:text-[#444]'} transition-all`}
                        >
                          <Star size={16} fill={lead.isStarred ? "currentColor" : "none"} />
                        </button>
                        <span className={`text-sm font-medium transition-colors ${theme === 'dark' ? 'text-[#e0e0e0]' : 'text-[#333]'} group-hover:text-[#c5a059]`}>{lead.fullName}</span>
                      </div>
                      {lead.tags && lead.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1 ml-7">
                          {lead.tags.map((tag: string) => (
                            <span key={tag} className={`text-[7px] uppercase tracking-tighter px-1 border ${theme === 'dark' ? 'border-[#111] text-[#444]' : 'border-[#eee] text-[#999]'}`}>
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className={`p-4 text-sm italic font-light ${theme === 'dark' ? 'text-[#888]' : 'text-[#666]'}`}>{lead.businessName || '-'}</td>
                    <td className={`p-4 text-sm font-light ${theme === 'dark' ? 'text-[#666]' : 'text-[#888]'}`}>
                      <div className="flex items-center gap-2 group/email">
                        <span className="truncate max-w-[150px]">{lead.email}</span>
                        <button 
                          onClick={() => {
                            copyToClipboard(lead.email);
                          }}
                          className="opacity-0 group-hover/email:opacity-100 transition-opacity p-1 text-[#333] hover:text-[#c5a059]"
                          title="Copy Email"
                        >
                          <Copy size={12} /> 
                        </button>
                      </div>
                    </td>
                    <td className="p-4 text-xs">
                      {(() => {
                        const priority = getPriority(lead.budget);
                        const isHigh = priority.label === 'Elite' || priority.label === 'High';
                        return (
                          <div className={`flex items-center gap-2 ${isHigh ? 'relative' : ''}`}>
                            {isHigh && <div className="absolute -left-2 top-0 bottom-0 w-0.5 bg-[#c5a059] shadow-[0_0_10px_#c5a059]" />}
                            <div className={`w-1 h-1 rounded-full ${priority.color.replace('text-', 'bg-')}`} />
                            <span className={`text-[10px] font-bold uppercase tracking-widest ${priority.color}`}>
                              {priority.label}
                            </span>
                          </div>
                        );
                      })()}
                    </td>
                    <td className="p-4 text-xs">
                      <span className={`px-2 py-1 border text-[9px] uppercase tracking-widest font-bold ${getStatusColor(lead.status || 'new')}`}>
                        {lead.status || 'new'}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleReplyEmail(lead); }}
                          className="text-[#333] hover:text-[#c5a059] transition-all p-2 transform hover:scale-110"
                          title="Quick Reply"
                        >
                          <Mail size={16} />
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); setSelectedLead(lead); }}
                          className="text-[#333] hover:text-[#c5a059] transition-all p-2 transform hover:scale-110"
                          title="View Details"
                        >
                          <Maximize2 size={16} />
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleDeleteLead(lead.id); }}
                          className="text-[#333] hover:text-red-500 transition-all p-2 transform hover:scale-110"
                          title="Delete Inquiry"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
          </div>
        </motion.div>

        {/* Pagination Controls */}
        <div className="flex items-center justify-between mt-6">
          <span className={`text-sm transition-colors ${theme === 'dark' ? 'text-[#666]' : 'text-[#999]'}`}>Page {page} of {Math.max(1, totalPages)} ({totalLeads} total leads)</span>
          <div className="flex gap-2">
            <button 
              onClick={fetchPrevPage}
              disabled={page === 1 || loading}
              className={`p-2 border transition-all disabled:opacity-50 disabled:cursor-not-allowed ${theme === 'dark' ? 'border-[#222] bg-[#111] hover:bg-[#222] text-white' : 'border-[#eee] bg-white hover:bg-[#fafafa] text-black'}`}
            >
              <ChevronLeft size={16} />
            </button>
            <button 
              onClick={fetchNextPage}
              disabled={!hasNext || loading}
              className={`p-2 border transition-all disabled:opacity-50 disabled:cursor-not-allowed ${theme === 'dark' ? 'border-[#222] bg-[#111] hover:bg-[#222] text-white' : 'border-[#eee] bg-white hover:bg-[#fafafa] text-black'}`}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </main>

      {/* Team Management Modal */}
      <AnimatePresence>
        {showTeamModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowTeamModal(false)}
              className={`absolute inset-0 backdrop-blur-md ${theme === 'dark' ? 'bg-black/90' : 'bg-white/90'}`}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className={`relative border w-full max-w-lg flex flex-col rounded-sm overflow-hidden shadow-2xl ${theme === 'dark' ? 'bg-[#050505] border-[#111]' : 'bg-white border-[#eee]'}`}
            >
              <div className={`p-6 border-b flex justify-between items-center ${theme === 'dark' ? 'border-[#111] bg-[#000]' : 'border-[#eee] bg-[#fafafa]'}`}>
                <div>
                  <h2 className={`text-xl font-serif font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-black'}`}>Team Management</h2>
                  <p className={`text-[9px] uppercase tracking-widest mt-1 font-bold ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Authorized Administrators</p>
                </div>
                <button onClick={() => setShowTeamModal(false)} className={`${theme === 'dark' ? 'text-[#444] hover:text-white' : 'text-[#999] hover:text-black'}`}>
                  <X size={20} />
                </button>
              </div>

              <div className="p-6">
                <div className="mb-8">
                  <h3 className={`text-[10px] uppercase tracking-[0.2em] mb-4 font-black ${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'}`}>Add New Admin</h3>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#333]" />
                      <input 
                        type="email" 
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        placeholder="admin@nexarislabs.com"
                        className={`w-full border pl-10 pr-4 py-3 text-xs focus:outline-none focus:border-[#c5a059] ${theme === 'dark' ? 'bg-[#0a0a0a] border-[#111] text-white' : 'bg-white border-[#eee] text-black'}`}
                      />
                    </div>
                    <button 
                      onClick={handleAddAdmin}
                      disabled={isAddingAdmin}
                      className="px-6 py-3 bg-[#c5a059] text-black text-[10px] uppercase font-black hover:bg-white transition-all disabled:opacity-50"
                    >
                      {isAddingAdmin ? 'Adding...' : 'Authorize'}
                    </button>
                  </div>
                  <p className="mt-3 text-[9px] text-[#c5a059] italic font-medium leading-relaxed">
                    * New admins must verify their email address in their inbox before they can gain access.
                  </p>
                </div>

                <h3 className={`text-[10px] uppercase tracking-[0.2em] mb-4 font-black ${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'}`}>Active Team</h3>
                <div className={`border divide-y ${theme === 'dark' ? 'border-[#111] divide-[#111]' : 'border-[#eee] divide-[#eee]'}`}>
                  {admins.length === 0 ? (
                    <div className="p-10 text-center text-[#333] italic text-xs">Loading team members...</div>
                  ) : (
                    admins.map((admin) => (
                      <div key={admin.email} className={`p-4 flex items-center justify-between group ${theme === 'dark' ? 'hover:bg-[#080808]' : 'hover:bg-[#fafafa]'}`}>
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black ${theme === 'dark' ? 'bg-[#111] text-[#444]' : 'bg-[#eee] text-[#999]'}`}>
                            {admin.email[0].toUpperCase()}
                          </div>
                          <div>
                            <p className={`text-xs font-bold ${theme === 'dark' ? 'text-[#e0e0e0]' : 'text-[#1a1a1a]'}`}>{admin.email}</p>
                            <p className="text-[9px] uppercase tracking-tighter text-[#444]">
                              {admin.email === 'kwamuisrael@gmail.com' ? 'Super Admin / Owner' : 'Administrator'}
                            </p>
                          </div>
                        </div>
                        {admin.email !== 'kwamuisrael@gmail.com' && (
                          <button 
                            onClick={() => handleRemoveAdmin(admin.email)}
                            className="md:opacity-0 group-hover:opacity-100 p-2 text-red-500/50 hover:text-red-500 transition-all"
                            title="Revoke Access"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Lead Detail Modal */}
      <AnimatePresence>
        {selectedLead && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedLead(null)}
              className={`absolute inset-0 backdrop-blur-md ${theme === 'dark' ? 'bg-black/90' : 'bg-white/90'}`}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className={`relative border w-full max-w-4xl max-h-[90vh] flex flex-col rounded-sm overflow-hidden print-container shadow-[0_40px_80px_rgba(0,0,0,0.5)] ${theme === 'dark' ? 'bg-[#050505] border-[#111]' : 'bg-white border-[#eee]'}`}
              ref={printRef}
            >
              <div className={`p-4 md:p-8 border-b transition-colors flex justify-between items-start ${theme === 'dark' ? 'border-[#111] bg-[#000]' : 'border-[#eee] bg-[#fcfcfc]'}`}>
                <div className="max-w-[70%]">
                  <div className="flex items-center gap-3">
                    <h2 className={`text-xl md:text-3xl font-serif font-bold tracking-tight leading-tight truncate ${theme === 'dark' ? 'text-white' : 'text-black'}`}>{selectedLead.fullName}</h2>
                    <button 
                      onClick={() => toggleStar(selectedLead)}
                      className={`transition-all ${selectedLead.isStarred ? 'text-[#c5a059]' : 'text-[#444] hover:text-[#c5a059]'}`}
                      title={selectedLead.isStarred ? "Unstar" : "Star"}
                    >
                      <Star size={24} fill={selectedLead.isStarred ? "currentColor" : "none"} className="md:w-7 md:h-7" />
                    </button>
                  </div>
                  <p className="text-[#c5a059] text-[9px] md:text-[10px] uppercase tracking-[0.2em] md:tracking-[0.3em] font-black truncate">{selectedLead.businessName || 'Independent Client'}</p>
                </div>
                <div className="flex gap-1 md:gap-2 no-print">
                  <button 
                    onClick={handlePrint}
                    className={`p-2 md:p-3 transition-all border hover:text-[#c5a059] hover:border-[#c5a059]/30 ${theme === 'dark' ? 'text-[#444] bg-[#080808] border-[#111]' : 'text-[#bbb] bg-white border-[#eee]'}`}
                    title="Print Inquiry"
                  >
                    <Printer size={16} className="md:w-[18px] md:h-[18px]" />
                  </button>
                  <button 
                    onClick={() => handleReplyEmail()}
                    className={`p-2 md:p-3 transition-all border hover:text-[#c5a059] hover:border-[#c5a059]/30 ${theme === 'dark' ? 'text-[#444] bg-[#080808] border-[#111]' : 'text-[#bbb] bg-white border-[#eee]'}`}
                    title="Reply via Email"
                  >
                    <Mail size={16} className="md:w-[18px] md:h-[18px]" />
                  </button>
                  <button 
                    onClick={() => handleDeleteLead(selectedLead.id)}
                    className={`p-2 md:p-3 transition-all border text-red-500/50 hover:text-red-500 hover:border-red-500/30 ${theme === 'dark' ? 'bg-[#080808] border-[#111]' : 'bg-white border-[#eee]'}`}
                    title="Delete Permanently"
                  >
                    <Trash2 size={16} className="md:w-[18px] md:h-[18px]" />
                  </button>
                  <button 
                    onClick={() => setSelectedLead(null)}
                    className={`p-2 md:p-3 transition-all border ${theme === 'dark' ? 'text-[#444] bg-[#080808] border-[#111] hover:text-white hover:border-[#333]' : 'text-[#bbb] bg-white border-[#eee] hover:text-black hover:border-black/20'}`}
                  >
                    <X size={18} className="md:w-5 md:h-5" />
                  </button>
                </div>
              </div>
              
              <div className={`p-4 md:p-8 overflow-y-auto w-full custom-scrollbar transition-colors ${theme === 'dark' ? 'bg-[#050505]' : 'bg-white'}`}>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
                  <div className="space-y-10">
                    <section>
                      <h3 className={`text-[10px] uppercase tracking-[0.2em] mb-4 font-black border-b pb-2 ${theme === 'dark' ? 'text-[#444] border-[#111]' : 'text-[#bbb] border-[#eee]'}`}>Inquiry Tags</h3>
                      <div className="space-y-4 no-print">
                        <div className="flex flex-wrap gap-2">
                          {selectedLead.tags?.map((tag: string) => (
                            <div key={tag} className="flex items-center gap-1 bg-[#c5a059]/10 border border-[#c5a059]/30 text-[#c5a059] px-2 py-1 text-[9px] uppercase tracking-widest font-bold group">
                              <span>{tag}</span>
                              <button onClick={() => handleRemoveTag(tag)} className="opacity-50 hover:opacity-100"><X size={10} /></button>
                            </div>
                          ))}
                          {(!selectedLead.tags || selectedLead.tags.length === 0) && (
                            <p className="text-[10px] text-[#444] italic">No custom tags assigned</p>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <Tag size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#333]" />
                            <input 
                              type="text" 
                              value={newTag}
                              onChange={(e) => setNewTag(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && handleAddTag()}
                              placeholder="New tag..."
                              className={`w-full border pl-9 pr-4 py-2 text-[10px] uppercase tracking-widest focus:outline-none focus:border-[#c5a059] ${theme === 'dark' ? 'bg-[#0a0a0a] border-[#111] text-white' : 'bg-white border-[#eee] text-black'}`}
                            />
                          </div>
                          <button 
                            onClick={handleAddTag}
                            className="px-3 py-2 bg-[#c5a059] text-black text-[10px] uppercase font-black hover:bg-white transition-all shadow-md flex items-center justify-center"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                      <div className="hidden print:block">
                        <p className="text-sm font-medium">{selectedLead.tags?.join(', ')}</p>
                      </div>
                    </section>

                    <section className="no-print">
                      <h3 className={`text-[10px] uppercase tracking-[0.2em] mb-4 font-black border-b pb-2 ${theme === 'dark' ? 'text-[#444] border-[#111]' : 'text-[#bbb] border-[#eee]'}`}>Status</h3>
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
                               className={`w-full px-4 py-2 border text-[9px] uppercase font-bold tracking-widest transition-all ${theme === 'dark' ? 'bg-[#111] border-[#222] text-[#666] hover:text-white' : 'bg-[#fafafa] border-[#eee] text-[#999] hover:text-black'}`}
                             >
                               Move back to Inquiry
                             </button>
                           )}
                         </div>
                      </div>
                    </section>

                    <section>
                      <h3 className={`text-[10px] uppercase tracking-[0.2em] mb-4 font-black border-b pb-2 ${theme === 'dark' ? 'text-[#444] border-[#111]' : 'text-[#bbb] border-[#eee]'}`}>Communication</h3>
                      <div className="space-y-4">
                        <div>
                          <p className={`text-[10px] uppercase tracking-widest mb-1 ${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'}`}>Email Address</p>
                          <div className="flex items-center gap-2 group/email cursor-pointer" onClick={() => copyToClipboard(selectedLead.email)}>
                            <p className={`text-sm font-mono transition-colors ${theme === 'dark' ? 'text-[#e0e0e0] group-hover/email:text-[#c5a059]' : 'text-[#1a1a1a] group-hover/email:text-[#c5a059]'}`}>{selectedLead.email}</p>
                            <span className={`text-[8px] uppercase tracking-tighter opacity-0 group-hover/email:opacity-100 transition-opacity ${theme === 'dark' ? 'text-[#444]' : 'text-[#999]'}`}>Copy</span>
                          </div>
                        </div>
                        <div>
                          <p className={`text-[10px] uppercase tracking-widest mb-1 ${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'}`}>Phone Number</p>
                          <p className={`text-sm transition-colors hover:text-[#c5a059] ${theme === 'dark' ? 'text-[#e0e0e0]' : 'text-[#1a1a1a]'}`} onClick={() => copyToClipboard(`${selectedLead.countryCode} ${selectedLead.phoneNumber}`)}>{selectedLead.countryCode} {selectedLead.phoneNumber}</p>
                        </div>
                        <div>
                          <p className={`text-[10px] uppercase tracking-widest mb-1 ${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'}`}>Preferred Method</p>
                          <p className="text-sm text-[#c5a059] font-medium uppercase tracking-wider">{selectedLead.preferredContactMethod}</p>
                        </div>
                      </div>
                    </section>

                    <section>
                      <h3 className={`text-[10px] uppercase tracking-[0.2em] mb-4 font-black border-b pb-2 ${theme === 'dark' ? 'text-[#444] border-[#111]' : 'text-[#bbb] border-[#eee]'}`}>Project Terms</h3>
                      <div className="space-y-4">
                        <div>
                          <p className={`text-[10px] uppercase tracking-widest mb-1 ${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'}`}>Budget Range</p>
                          <p className={`text-sm font-serif ${theme === 'dark' ? 'text-white' : 'text-black'}`}>{selectedLead.budget}</p>
                        </div>
                        <div>
                          <p className={`text-[10px] uppercase tracking-widest mb-1 ${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'}`}>Launch Date</p>
                          <p className={`text-sm ${theme === 'dark' ? 'text-white' : 'text-black'}`}>{selectedLead.launchDate}</p>
                        </div>
                        <div className={`p-4 ${selectedLead.agreeDeposit ? (theme === 'dark' ? 'bg-[#c5a059]/5 border border-[#c5a059]/20' : 'bg-[#c5a059]/10 border border-[#c5a059]/30') : 'bg-red-500/5 border border-red-500/20'}`}>
                          <p className={`text-[10px] uppercase tracking-widest font-bold ${selectedLead.agreeDeposit ? 'text-[#c5a059]' : 'text-red-500'}`}>
                            {selectedLead.agreeDeposit ? "Deposit Agreed ✓" : "Deposit Not Agreed ✗"}
                          </p>
                        </div>
                      </div>
                    </section>
                  </div>

                  <div className="md:col-span-2 space-y-10">
                    <section>
                      <h3 className={`text-[10px] uppercase tracking-[0.2em] mb-4 font-black border-b pb-2 ${theme === 'dark' ? 'text-[#444] border-[#111]' : 'text-[#bbb] border-[#eee]'}`}>Business Overview</h3>
                      <div className="space-y-6">
                        <div>
                          <p className={`text-[10px] uppercase tracking-widest mb-2 font-black italic ${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'}`}>What they do</p>
                          <p className={`text-sm leading-relaxed font-medium ${theme === 'dark' ? 'text-[#e0e0e0]' : 'text-[#1a1a1a]'}`}>{selectedLead.whatDoesBusinessDo}</p>
                        </div>
                        <div>
                          <p className={`text-[10px] uppercase tracking-widest mb-2 font-black italic ${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'}`}>Target Audience</p>
                          <p className={`text-sm leading-relaxed font-medium ${theme === 'dark' ? 'text-[#e0e0e0]' : 'text-[#1a1a1a]'}`}>{selectedLead.targetAudience}</p>
                        </div>
                        <div>
                          <p className={`text-[10px] uppercase tracking-widest mb-2 font-black italic ${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'}`}>Unique Value Proposition</p>
                          <p className={`text-sm leading-relaxed font-medium ${theme === 'dark' ? 'text-[#e0e0e0]' : 'text-[#1a1a1a]'}`}>{selectedLead.uniqueAboutBusiness}</p>
                        </div>
                      </div>
                    </section>

                    <section>
                      <h3 className={`text-[10px] uppercase tracking-[0.2em] mb-4 font-black border-b pb-2 ${theme === 'dark' ? 'text-[#444] border-[#111]' : 'text-[#bbb] border-[#eee]'}`}>Requirements & Assets</h3>
                      <div className="grid grid-cols-2 gap-8">
                        <div>
                          <p className={`text-[10px] uppercase tracking-widest mb-3 ${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'}`}>Project Features</p>
                          <div className="flex flex-wrap gap-2">
                            {selectedLead.projectFeatures?.map((f: string) => (
                              <span key={f} className={`px-2 py-1 border text-[9px] uppercase tracking-widest transition-all ${theme === 'dark' ? 'bg-[#111] border-[#222] text-[#888]' : 'bg-[#fafafa] border-[#eee] text-[#999]'}`}>{f}</span>
                            ))}
                          </div>
                        </div>
                        <div>
                          <p className={`text-[10px] uppercase tracking-widest mb-3 ${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'}`}>Style Preferences</p>
                          <div className="flex flex-wrap gap-2">
                            {selectedLead.stylePreferences?.map((s: string) => (
                              <span key={s} className="px-2 py-1 bg-[#c5a059]/10 border border-[#c5a059]/30 text-[9px] uppercase tracking-widest text-[#c5a059]">{s}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                      
                      {selectedLead.logoFile && (
                        <div className={`mt-8 pt-8 border-t ${theme === 'dark' ? 'border-[#111]' : 'border-[#eee]'}`}>
                          <p className={`text-[10px] uppercase tracking-widest mb-4 ${theme === 'dark' ? 'text-[#666]' : 'text-[#bbb]'}`}>Branding Asset</p>
                          <div className="flex items-center gap-6">
                            {selectedLead.logoFile.startsWith('data:image/') ? (
                              <div className={`p-4 border inline-block ${theme === 'dark' ? 'bg-[#111] border-[#222]' : 'bg-[#fafafa] border-[#eee]'}`}>
                                <img src={selectedLead.logoFile} alt="Logo asset" className="max-h-32 opacity-80 hover:opacity-100 transition-opacity" />
                              </div>
                            ) : (
                              <div className={`p-6 border text-center w-full ${theme === 'dark' ? 'bg-[#111] border-[#222]' : 'bg-[#fafafa] border-[#eee]'}`}>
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

                    <section className={`no-print mt-10 pt-10 border-t ${theme === 'dark' ? 'border-[#111]' : 'border-[#eee]'}`}>
                      <h3 className={`text-[10px] uppercase tracking-[0.2em] mb-4 font-black ${theme === 'dark' ? 'text-[#444]' : 'text-[#bbb]'}`}>Internal Admin Notes</h3>
                      <div className="space-y-4">
                        <textarea 
                          value={internalNotes}
                          onChange={(e) => setInternalNotes(e.target.value)}
                          placeholder="Write sensitive internal details, estimates, or status log here..."
                          className={`w-full border p-4 text-sm min-h-[150px] focus:outline-none focus:border-[#c5a059]/50 transition-colors placeholder-[#333] font-light ${theme === 'dark' ? 'bg-[#0a0a0a] border-[#111] text-[#e0e0e0]' : 'bg-[#fafafa] border-[#eee] text-[#1a1a1a]'}`}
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

                    <section className={`mt-10 pt-10 border-t no-print ${theme === 'dark' ? 'border-[#111]' : 'border-[#eee]'}`}>
                      <div className="flex justify-between items-center mb-6">
                        <div className="flex items-center gap-6">
                          <h3 className={`text-[10px] uppercase tracking-[0.2em] font-black ${theme === 'dark' ? 'text-[#444]' : 'text-[#bbb]'}`}>Activity History</h3>
                          <button 
                            onClick={(e) => { e.stopPropagation(); clearActivities(selectedLead.id); }}
                            className={`text-[10px] uppercase tracking-widest font-black transition-all pb-1 border-b border-transparent hover:border-red-500 hover:text-red-500 ${theme === 'dark' ? 'text-[#333]' : 'text-[#bbb]'}`}
                          >
                            Clear History
                          </button>
                        </div>
                        <Clock size={16} className={theme === 'dark' ? "text-[#222]" : "text-[#eee]"} />
                      </div>
                      <div className="space-y-4">
                        {selectedLead.activities && selectedLead.activities.length > 0 ? (
                          selectedLead.activities.map((activity: any, i: number) => (
                            <div key={i} className="flex gap-4 items-start group/activity">
                              <div className={`mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${theme === 'dark' ? 'bg-[#333]' : 'bg-[#eee]'}`} />
                              <div className="flex-1 min-w-0">
                                <p className={`text-[11px] font-medium break-words ${theme === 'dark' ? 'text-[#e0e0e0]' : 'text-[#1a1a1a]'}`}>{activity.action}</p>
                                <p className={`text-[9px] uppercase tracking-widest mt-0.5 ${theme === 'dark' ? 'text-[#555]' : 'text-[#bbb]'}`}>
                                  {activity.actor} — {format(new Date(activity.timestamp), 'MMM dd, HH:mm')}
                                </p>
                              </div>
                              <button 
                                onClick={() => deleteActivity(selectedLead.id, i)}
                                className={`transition-opacity p-1 hover:text-red-500 md:opacity-0 md:group-hover/activity:opacity-100 ${theme === 'dark' ? 'text-[#333]' : 'text-[#ccc]'}`}
                                title="Delete entry"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          ))
                        ) : (
                          <div className={`flex items-center gap-3 italic py-4 ${theme === 'dark' ? 'text-[#333]' : 'text-[#eee]'}`}>
                            <AlertCircle size={14} />
                            <p className="text-[10px] uppercase tracking-[0.2em]">No history recorded yet</p>
                          </div>
                        )}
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
