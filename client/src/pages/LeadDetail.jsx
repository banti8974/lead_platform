import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Navbar from "../components/Navbar";
import StatusBadge from "../components/StatusBadge";

const STATUSES = ["new", "contacted", "qualified", "converted", "lost"];

export default function LeadDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();

  const [lead, setLead] = useState(null);
  const [notes, setNotes] = useState([]);
  const [activity, setActivity] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Note form
  const [noteText, setNoteText] = useState("");
  const [noteLoading, setNoteLoading] = useState(false);

  // Active tab
  const [tab, setTab] = useState("notes");

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [leadRes, notesRes, activityRes] = await Promise.all([
          api.get(`/leads/${id}`),
          api.get(`/leads/${id}/notes`),
          api.get(`/leads/${id}/activity`),
        ]);
        setLead(leadRes.data);
        setNotes(notesRes.data);
        setActivity(activityRes.data);

        // Fetch users list if admin (for assignment dropdown)
        if (isAdmin) {
          const usersRes = await api.get("/users");
          setUsers(usersRes.data);
        }
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load lead.");
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [id, isAdmin]);

  // Update lead status
  const handleStatusChange = async (newStatus) => {
    try {
      const res = await api.patch(`/leads/${id}/status`, { status: newStatus });
      setLead(res.data);
      // Refresh activity
      const actRes = await api.get(`/leads/${id}/activity`);
      setActivity(actRes.data);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update status.");
    }
  };

  // Assign lead to user (admin only)
  const handleAssign = async (userId) => {
    try {
      const res = await api.patch(`/leads/${id}/assign`, { userId: userId || null });
      setLead(res.data);
      const actRes = await api.get(`/leads/${id}/activity`);
      setActivity(actRes.data);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to assign lead.");
    }
  };

  // Add a note
  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setNoteLoading(true);
    try {
      const res = await api.post(`/leads/${id}/notes`, { content: noteText });
      setNotes([res.data, ...notes]);
      setNoteText("");
      const actRes = await api.get(`/leads/${id}/activity`);
      setActivity(actRes.data);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to add note.");
    } finally {
      setNoteLoading(false);
    }
  };

  // Delete lead (admin only)
  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this lead? This cannot be undone.")) return;
    try {
      await api.delete(`/leads/${id}`);
      navigate("/dashboard");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete lead.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-3xl mx-auto px-4 py-12 text-center">
          <p className="text-red-600 font-medium">{error}</p>
          <Link to="/dashboard" className="text-blue-600 text-sm mt-4 inline-block hover:underline">
            ← Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
          <Link to="/dashboard" className="hover:text-blue-600">Leads</Link>
          <span>/</span>
          <span className="text-gray-900 font-medium">{lead.name}</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Left: Lead Info Card */}
          <div className="lg:col-span-1 space-y-4">

            {/* Lead info */}
            <div className="card p-5">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">{lead.name}</h2>
                  <p className="text-gray-500 text-sm">{lead.email}</p>
                </div>
                <StatusBadge status={lead.status} />
              </div>

              <div className="space-y-2 text-sm">
                {lead.phone && (
                  <div className="flex gap-2">
                    <span className="text-gray-400 w-16 shrink-0">Phone</span>
                    <span className="text-gray-700">{lead.phone}</span>
                  </div>
                )}
                {lead.company && (
                  <div className="flex gap-2">
                    <span className="text-gray-400 w-16 shrink-0">Company</span>
                    <span className="text-gray-700">{lead.company}</span>
                  </div>
                )}
                <div className="flex gap-2">
                  <span className="text-gray-400 w-16 shrink-0">Created</span>
                  <span className="text-gray-700">{new Date(lead.createdAt).toLocaleDateString()}</span>
                </div>
              </div>

              {lead.message && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Message</p>
                  <p className="text-sm text-gray-700">{lead.message}</p>
                </div>
              )}
            </div>

            {/* Status update */}
            <div className="card p-5">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Update Status</p>
              <div className="space-y-1.5">
                {STATUSES.map((s) => (
                  <button
                    key={s}
                    onClick={() => handleStatusChange(s)}
                    className={`w-full text-left text-sm px-3 py-2 rounded-lg transition-colors capitalize
                      ${lead.status === s
                        ? "bg-blue-50 text-blue-700 font-semibold"
                        : "text-gray-600 hover:bg-gray-50"
                      }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Assign lead (admin only) */}
            {isAdmin && (
              <div className="card p-5">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Assign To</p>
                <select
                  value={lead.assignedTo?._id || ""}
                  onChange={(e) => handleAssign(e.target.value)}
                  className="input text-sm"
                >
                  <option value="">Unassigned</option>
                  {users.map((u) => (
                    <option key={u._id} value={u._id}>{u.name} ({u.role})</option>
                  ))}
                </select>
              </div>
            )}

            {/* Delete (admin only) */}
            {isAdmin && (
              <button onClick={handleDelete} className="btn-danger w-full text-sm">
                Delete Lead
              </button>
            )}
          </div>

          {/* Right: Notes + Activity */}
          <div className="lg:col-span-2 space-y-4">

            {/* Tabs */}
            <div className="flex border-b border-gray-200">
              {["notes", "activity"].map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`px-4 py-2 text-sm font-medium capitalize border-b-2 transition-colors
                    ${tab === t
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700"
                    }`}
                >
                  {t}
                  <span className="ml-1.5 text-xs bg-gray-100 text-gray-500 rounded-full px-1.5 py-0.5">
                    {t === "notes" ? notes.length : activity.length}
                  </span>
                </button>
              ))}
            </div>

            {/* Notes tab */}
            {tab === "notes" && (
              <div>
                {/* Add note form */}
                <form onSubmit={handleAddNote} className="card p-4 mb-4">
                  <textarea
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    className="input resize-none mb-3"
                    rows={3}
                    placeholder="Add a note about this lead..."
                  />
                  <button type="submit" disabled={noteLoading || !noteText.trim()} className="btn-primary text-sm">
                    {noteLoading ? "Adding..." : "Add Note"}
                  </button>
                </form>

                {/* Notes list */}
                {notes.length === 0 ? (
                  <div className="card p-8 text-center text-gray-400">
                    <p className="text-sm">No notes yet. Add one above.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {notes.map((note) => (
                      <div key={note._id} className="card p-4">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center">
                              <span className="text-blue-700 font-semibold text-xs">
                                {note.author?.name?.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <span className="text-sm font-medium text-gray-800">{note.author?.name}</span>
                          </div>
                          <span className="text-xs text-gray-400">
                            {new Date(note.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-sm text-gray-700 leading-relaxed">{note.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Activity tab */}
            {tab === "activity" && (
              <div>
                {activity.length === 0 ? (
                  <div className="card p-8 text-center text-gray-400">
                    <p className="text-sm">No activity recorded yet.</p>
                  </div>
                ) : (
                  <div className="card divide-y divide-gray-100">
                    {activity.map((item) => (
                      <div key={item._id} className="flex items-start gap-3 p-4">
                        {/* Timeline dot */}
                        <div className="w-2 h-2 bg-blue-400 rounded-full mt-2 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-800">{item.action}</p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {item.performedBy ? item.performedBy.name : "Public"} ·{" "}
                            {new Date(item.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer credit */}
      <footer className="text-center text-xs text-gray-400 py-6 border-t border-gray-200 mt-8">
        Built for{" "}
        <a href="https://digitalheroesco.com" target="_blank" rel="noreferrer" className="underline hover:text-gray-600">
          Digital Heroes Training Task
        </a>
      </footer>
    </div>
  );
}
