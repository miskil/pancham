import { useState, useEffect } from "react";
import * as api from "../api/admin";
import { VillageStageTracker } from "../components/VillageStageTracker";
import { VillageChannel } from "../components/VillageChannel";
import { Thread } from "../components/Thread";
import { PlanMilestonesViewer } from "../components/PlanMilestonesViewer";
import { AnubhavFeed } from "../components/AnubhavFeed";
import { RichText } from "../components/RichText";
import { formatEnglishNumber, parseLocaleNumber } from "../utils/numbers";
import { InfographicModal } from "../components/InfographicModal";
import { VillageView, VILLAGE_PROFILE_SECTIONS } from "./VillageView";

const TABS = ["Dashboard", "Onboard", "Proposals", "Org", "MoU", "Plans", "Status", "Funding", "Users", "Anubhav"];
const MOU_STATUSES = ["DRAFT", "SENT", "SIGNED", "EXPIRED", "TERMINATED"];
const VILLAGE_VIEW_ENABLED = import.meta.env.VITE_ADMIN_VILLAGE_VIEW === "true";
const STAGE_PROGRESS = {
  PROPOSAL: 25,
  PLAN: 50,
  ACTIVE: 75,
  COMPLETED: 100,
};

function stageProgress(stage) {
  return STAGE_PROGRESS[stage] ?? 0;
}

function ExportDriveButton({ onExport }) {
  const [state, setState] = useState("idle"); // idle | loading | done | error

  async function handleClick() {
    setState("loading");
    try {
      const { blob, filename } = await onExport();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setState("done");
    } catch (err) {
      setState("error");
      alert("Export failed: " + err.message);
    }
  }

  return (
    <button onClick={handleClick} disabled={state === "loading"}
      className="btn-sm bg-gray-700 disabled:opacity-50">
      {state === "loading" ? "Exporting…" : "Export DOCX"}
    </button>
  );
}

export function AdminView() {
  const [tab, setTab] = useState("Dashboard");
  const [preview, setPreview] = useState(null); // { token, village_name }

  if (preview) {
    return (
      <div>
        <div className="bg-yellow-400 text-yellow-900 px-4 py-2 flex items-center justify-between text-sm font-medium">
          <span>Previewing as village: <strong>{preview.village_name}</strong></span>
          <button onClick={() => setPreview(null)} className="underline">Back to Admin</button>
        </div>
        <VillageView previewToken={preview.token} />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <div className="app-frame">
      <header className="topbar">
        <div>
          <p className="topbar-kicker">Operations Console</p>
          <span className="topbar-title">Pancham Admin</span>
          <p className="topbar-subtitle">Manage village onboarding, keep review cycles moving, and curate donor-facing reporting from one production workspace.</p>
        </div>

      </header>
      <div className="tabbar">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`tab-pill ${tab === t ? "tab-pill-active" : "tab-pill-idle"}
            `}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="content-shell max-w-6xl mx-auto">
        {tab === "Dashboard" && <DashboardTab />}
        {tab === "Onboard" && <OnboardTab villageViewEnabled={VILLAGE_VIEW_ENABLED} onPreview={setPreview} />}
        {tab === "Proposals" && <ProposalsTab />}
        {tab === "Plans" && <PlansTab />}
        {tab === "Status" && <StatusTab />}
        {tab === "Funding" && <FundingTab />}
        {tab === "Org" && <OrgTab />}
        {tab === "MoU" && <MouTab />}
        {tab === "Users" && <AdminUsersTab />}
        {tab === "Anubhav" && <AnubhavTab />}
      </div>
      </div>
    </div>
  );
}

function DashboardTab() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ villages: [], proposals: [], plans: [], updates: [] });

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.listVillages().catch(() => []),
      api.listProposals().catch(() => []),
      api.listPlans().catch(() => []),
      api.listStatusUpdates().catch(() => []),
    ]).then(([villages, proposals, plans, updates]) => {
      if (!mounted) return;
      setData({ villages, proposals, plans, updates });
      setLoading(false);
    });
    return () => { mounted = false; };
  }, []);

  if (loading) {
    return <div className="surface-card p-5 text-sm text-ink-400">Loading dashboard...</div>;
  }

  const { villages, proposals, plans, updates } = data;
  const total = villages.length;
  const active = villages.filter((v) => v.is_active).length;
  const completed = villages.filter((v) => v.stage === "COMPLETED").length;
  const avgProgress = total ? Math.round(villages.reduce((sum, v) => sum + stageProgress(v.stage), 0) / total) : 0;
  const proposalReviewQueue = proposals.filter((p) => ["SUBMITTED", "AMENDED", "UNDER_REVIEW"].includes(p.status)).length;
  const planReviewQueue = plans.filter((p) => p.status === "SUBMITTED").length;
  const publishedUpdates = updates.filter((u) => u.is_published).length;
  const stageCounts = {
    PROPOSAL: villages.filter((v) => v.stage === "PROPOSAL").length,
    PLAN: villages.filter((v) => v.stage === "PLAN").length,
    ACTIVE: villages.filter((v) => v.stage === "ACTIVE").length,
    COMPLETED: villages.filter((v) => v.stage === "COMPLETED").length,
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total Villages" value={String(total)} />
        <StatCard label="Active Accounts" value={String(active)} />
        <StatCard label="Avg Progress" value={`${avgProgress}%`} />
        <StatCard label="Completed" value={String(completed)} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <StatCard label="Proposal Review Queue" value={String(proposalReviewQueue)} />
        <StatCard label="Plan Review Queue" value={String(planReviewQueue)} />
        <StatCard label="Published Updates" value={`${publishedUpdates}/${updates.length}`} />
      </div>

      <div className="bg-white rounded-xl border p-5">
        <h2 className="font-semibold text-gray-700 mb-3">Village Stage Distribution</h2>
        <div className="space-y-2">
          {Object.entries(stageCounts).map(([stage, count]) => (
            <div key={stage}>
              <div className="flex justify-between text-xs text-gray-600 mb-1">
                <span>{stage}</span>
                <span>{count}</span>
              </div>
              <div className="h-2 rounded bg-gray-100 overflow-hidden">
                <div
                  className="h-full bg-primary-600"
                  style={{ width: `${total ? Math.round((count / total) * 100) : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <StoragePanel villages={villages} />

      <div className="bg-white rounded-xl border p-5">
        <h2 className="font-semibold text-gray-700 mb-3">Progress by Village</h2>
        {villages.length === 0 ? (
          <p className="text-sm text-gray-400">No villages available.</p>
        ) : (
          <div className="space-y-2">
            {villages.map((v) => {
              const pct = stageProgress(v.stage);
              return (
                <div key={v.id} className="border rounded-lg p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-gray-700">{v.name}</span>
                    <span className="text-gray-500">{v.stage} • {pct}%</span>
                  </div>
                  <div className="h-2 rounded bg-gray-100 mt-2 overflow-hidden">
                    <div className="h-full bg-primary-600" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{v.sub_status || "No sub-status"}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function formatBytes(bytes) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

function StoragePanel({ villages }) {
  const [stats, setStats] = useState(null);
  const [archiveVillage, setArchiveVillage] = useState("");
  const [archiveTypes, setArchiveTypes] = useState({ media: true, evidence: true, anubhav: true });
  const [archiveState, setArchiveState] = useState("idle");

  useEffect(() => {
    api.getStorageStats().then(setStats).catch(() => {});
  }, []);

  async function handleArchive() {
    setArchiveState("loading");
    const types = Object.entries(archiveTypes).filter(([, v]) => v).map(([k]) => k).join(",");
    try {
      const { blob, filename } = await api.downloadStorageArchive(archiveVillage || null, types);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setArchiveState("done");
      setTimeout(() => setArchiveState("idle"), 3000);
    } catch (err) {
      setArchiveState("error");
      alert("Archive failed: " + err.message);
    }
  }

  const usedPct = stats ? Math.round((stats.used_bytes / stats.total_bytes) * 100) : 0;

  return (
    <div className="bg-white rounded-xl border p-5 space-y-5">
      <h2 className="font-semibold text-gray-700">Storage</h2>

      {stats ? (
        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-xs text-gray-500 mb-1">
              <span>{formatBytes(stats.used_bytes)} used</span>
              <span>{formatBytes(stats.free_bytes)} free of {formatBytes(stats.total_bytes)}</span>
            </div>
            <div className="h-2 rounded bg-gray-100 overflow-hidden">
              <div
                className={`h-full transition-all ${usedPct > 85 ? "bg-red-500" : usedPct > 65 ? "bg-amber-400" : "bg-primary-600"}`}
                style={{ width: `${usedPct}%` }}
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {stats.folders.map((f) => (
              <div key={f.name} className="rounded-lg bg-gray-50 border px-3 py-2 text-xs">
                <p className="font-medium text-gray-700 capitalize">{f.name}</p>
                <p className="text-gray-500">{f.file_count} files</p>
                <p className="text-gray-400">{formatBytes(f.size_bytes)}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm text-gray-400">Loading storage stats…</p>
      )}

      <div className="border-t pt-4 space-y-3">
        <h3 className="text-sm font-medium text-gray-600">Archive to local drive</h3>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Village (optional — leave blank for all)</label>
          <select
            value={archiveVillage}
            onChange={(e) => setArchiveVillage(e.target.value)}
            className="input-field text-sm"
          >
            <option value="">All villages</option>
            {(villages || []).map((v) => (
              <option key={v.id} value={v.id}>{v.name}</option>
            ))}
          </select>
        </div>
        <div>
          <p className="text-xs text-gray-500 mb-2">Asset types to include</p>
          <div className="flex gap-4 text-sm">
            {["media", "evidence", "anubhav"].map((t) => (
              <label key={t} className="flex items-center gap-1.5 text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={archiveTypes[t]}
                  onChange={(e) => setArchiveTypes((prev) => ({ ...prev, [t]: e.target.checked }))}
                />
                <span className="capitalize">{t}</span>
              </label>
            ))}
          </div>
        </div>
        <button
          onClick={handleArchive}
          disabled={archiveState === "loading" || !Object.values(archiveTypes).some(Boolean)}
          className="btn-sm bg-gray-700 disabled:opacity-50"
        >
          {archiveState === "loading" ? "Preparing ZIP…" : archiveState === "done" ? "Downloaded" : "Download ZIP"}
        </button>
      </div>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="bg-white rounded-xl border p-4">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-2xl font-semibold text-gray-800 mt-1">{value}</p>
    </div>
  );
}

function OnboardTab({ villageViewEnabled, onPreview }) {
  const [villages, setVillages] = useState([]);
  const [expandedUsers, setExpandedUsers] = useState(null); // village id
  const [form, setForm] = useState({ name: "", contact_whatsapp: "" });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => { api.listVillages().then(setVillages).catch(() => {}); }, []);

  async function previewVillage(id, name) {
    try {
      const data = await api.getPreviewToken(id);
      onPreview({ token: data.access_token, village_name: name });
    } catch (err) { alert(err.message); }
  }

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    try {
      const v = await api.onboardVillage({ name: form.name, contact_whatsapp: form.contact_whatsapp });
      setResult({ ...v, contact_whatsapp: form.contact_whatsapp });
      setVillages((prev) => [v, ...prev]);
      setForm({ name: "", contact_whatsapp: "" });
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border p-5">
        <h2 className="font-semibold text-gray-700 mb-4">Onboard a Village</h2>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Village Name</label>
            <input
              required
              className="w-full border rounded px-3 py-2 text-sm"
              placeholder="e.g. Kusumbi"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Contact WhatsApp Number</label>
            <input
              required
              className="w-full border rounded px-3 py-2 text-sm"
              placeholder="e.g. 919876543210"
              value={form.contact_whatsapp}
              onChange={(e) => setForm((p) => ({ ...p, contact_whatsapp: e.target.value }))}
            />
            <p className="text-xs text-gray-400 mt-1">Include country code, no spaces or + (e.g. 919876543210)</p>
          </div>
          <button type="submit" disabled={loading} className="bg-primary-700 text-white rounded px-4 py-2 text-sm disabled:opacity-60">
            {loading ? "Creating…" : "Create Village"}
          </button>
        </form>
        {result && (() => {
          const waNum = (result.contact_whatsapp || "").replace(/[^\d]/g, "");
          const waMsg = encodeURIComponent(
            `Pancham login details for ${result.name}:\nUsername: ${result.login_username}\nPassword: ${result.temp_password}\n\nLogin at: ${window.location.origin}`
          );
          const waLink = waNum ? `https://wa.me/${waNum}?text=${waMsg}` : null;
          return (
            <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-xl text-sm space-y-3">
              <p className="font-semibold text-green-800">Village created!</p>
              <div className="grid grid-cols-1 gap-2">
                <div className="flex items-center justify-between gap-3 bg-white rounded-lg border border-green-200 px-3 py-2">
                  <span className="text-gray-500 text-xs w-24 shrink-0">Username</span>
                  <span className="font-mono font-semibold text-gray-900 flex-1">{result.login_username}</span>
                </div>
                <div className="flex items-center justify-between gap-3 bg-white rounded-lg border border-green-200 px-3 py-2">
                  <span className="text-gray-500 text-xs w-24 shrink-0">Password</span>
                  <span className="font-mono font-semibold text-gray-900 flex-1">{result.temp_password}</span>
                </div>
              </div>
              {waLink ? (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full rounded-lg bg-green-600 text-white px-3 py-2.5 text-sm font-semibold hover:bg-green-700 transition-colors"
                >
                  📲 Send credentials via WhatsApp
                </a>
              ) : (
                <p className="text-xs text-yellow-700 bg-yellow-50 border border-yellow-200 rounded p-2">No WhatsApp number — copy credentials manually.</p>
              )}
            </div>
          );
        })()}
      </div>

      <div className="bg-white rounded-xl border p-5">
        <h2 className="font-semibold text-gray-700 mb-3">All Villages</h2>
        {villages.length === 0 ? (
          <p className="text-sm text-gray-400">No villages yet.</p>
        ) : (
          <>
            <div className="space-y-3 md:hidden">
              {villages.map((v) => (
                <div key={v.id} className="rounded-xl border bg-white p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900 break-words">{v.name}</p>
                      <p className="text-sm text-gray-500 break-words">{v.district}</p>
                    </div>
                    <span className="bg-primary-100 text-primary-800 text-xs rounded px-2 py-0.5 shrink-0">{v.stage}</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 text-sm text-gray-700">
                    <p><span className="text-gray-500">NGO:</span> {v.ngo_name || "-"}</p>
                    <p><span className="text-gray-500">NGO Contact:</span> {v.ngo_contact_name || v.ngo_contact_phone || "-"}</p>
                    <p><span className="text-gray-500">Village Lead:</span> {v.village_lead_name || v.village_lead_phone || "-"}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="text-gray-500">Active:</span>
                    {v.is_active ? (
                      <span className="text-green-700">✓</span>
                    ) : (
                      <button onClick={() => api.deactivateVillage(v.id).then(() => setVillages((p) => p.map((x) => x.id === v.id ? { ...x, is_active: false } : x)))} className="text-red-500 text-xs">
                        Deactivate
                      </button>
                    )}
                    {villageViewEnabled && (
                      <button onClick={() => previewVillage(v.id, v.name)} className="text-xs text-primary-600 hover:underline">
                        View as Village
                      </button>
                    )}
                    <button onClick={() => setExpandedUsers(expandedUsers === v.id ? null : v.id)} className="text-xs text-gray-500 hover:underline">
                      Manage Users
                    </button>
                  </div>
                  {expandedUsers === v.id && <VillageUsersPanel villageId={v.id} villageName={v.name} />}
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm min-w-[760px]">
                <thead><tr className="text-left text-gray-500 border-b">
                  <th className="pb-2">Name</th><th className="pb-2">District</th>
                  <th className="pb-2">NGO</th><th className="pb-2">NGO Contact</th>
                  <th className="pb-2">Village Lead</th>
                  <th className="pb-2">Stage</th><th className="pb-2">Active</th>
                  <th className="pb-2">Users</th>
                  {villageViewEnabled && <th className="pb-2"></th>}
                </tr></thead>
                <tbody>
                  {villages.map((v) => (
                    <>
                      <tr key={v.id} className="border-b last:border-0">
                        <td className="py-2">{v.name}</td>
                        <td className="py-2 text-gray-500">{v.district}</td>
                        <td className="py-2 text-gray-600">{v.ngo_name || "-"}</td>
                        <td className="py-2 text-gray-600">{v.ngo_contact_name || v.ngo_contact_phone || "-"}</td>
                        <td className="py-2 text-gray-600">{v.village_lead_name || v.village_lead_phone || "-"}</td>
                        <td className="py-2"><span className="bg-primary-100 text-primary-800 text-xs rounded px-2 py-0.5">{v.stage}</span></td>
                        <td className="py-2">{v.is_active ? "✓" : <button onClick={() => api.deactivateVillage(v.id).then(() => setVillages((p) => p.map((x) => x.id === v.id ? { ...x, is_active: false } : x)))} className="text-red-500 text-xs">Deactivate</button>}</td>
                        <td className="py-2">
                          <button onClick={() => setExpandedUsers(expandedUsers === v.id ? null : v.id)} className="text-xs text-primary-600 hover:underline">
                            {expandedUsers === v.id ? "Hide" : "Manage"}
                          </button>
                        </td>
                        {villageViewEnabled && <td className="py-2"><button onClick={() => previewVillage(v.id, v.name)} className="text-xs text-primary-600 hover:underline">View as Village</button></td>}
                      </tr>
                      {expandedUsers === v.id && (
                        <tr><td colSpan={villageViewEnabled ? 9 : 8} className="pb-3">
                          <VillageUsersPanel villageId={v.id} villageName={v.name} />
                        </td></tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Village Users Panel ──────────────────────────────────────────────────────
function VillageUsersPanel({ villageId, villageName }) {
  const [users, setUsers] = useState(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newUserType, setNewUserType] = useState("VDC");
  const [newEmail, setNewEmail] = useState("");
  const [newResult, setNewResult] = useState(null);

  useEffect(() => {
    api.listVillageUsers(villageId).then(setUsers).catch(() => setUsers([]));
  }, [villageId]);

  async function addUser() {
    if (adding) return;
    setAdding(true);
    setNewResult(null);
    try {
      const u = await api.addVillageUser(villageId, {
        display_name: newName || null,
        login_username: newUsername || null,
        user_type: newUserType,
        email: newEmail || null,
      });
      setNewResult(u);
      setUsers((prev) => [...(prev || []), u]);
      setNewName("");
      setNewUsername("");
      setNewUserType("VDC");
      setNewEmail("");
    } catch (err) { alert(err.message); }
    finally { setAdding(false); }
  }

  async function resetPw(userId) {
    try {
      const r = await api.resetVillageUserPassword(villageId, userId);
      alert(`New password for ${r.login_username}:\n${r.temp_password}`);
    } catch (err) { alert(err.message); }
  }

  async function editEmail(u) {
    const next = prompt(`Email for ${u.login_username} (used for "forgot password" resets):`, u.email || "");
    if (next === null) return;
    try {
      const updated = await api.updateVillageUserEmail(villageId, u.id, next.trim() || null);
      setUsers((prev) => prev.map((x) => x.id === u.id ? updated : x));
    } catch (err) { alert(err.message); }
  }

  async function deactivate(userId) {
    if (!confirm("Deactivate this user?")) return;
    await api.deactivateVillageUser(villageId, userId);
    setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, is_active: false } : u));
  }

  return (
    <div className="mt-3 border rounded-lg bg-gray-50 p-3 space-y-3 text-sm">
      <p className="font-medium text-gray-700">Logins for {villageName}</p>
      {users === null ? (
        <p className="text-gray-400 text-xs">Loading…</p>
      ) : users.length === 0 ? (
        <p className="text-gray-400 text-xs">No users yet.</p>
      ) : (
        <table className="w-full text-xs">
          <thead><tr className="text-left text-gray-500 border-b">
            <th className="pb-1">Username</th><th className="pb-1">Name</th>
            <th className="pb-1">Type</th><th className="pb-1">Email</th>
            <th className="pb-1">Active</th><th className="pb-1"></th>
          </tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b last:border-0">
                <td className="py-1 font-mono">{u.login_username}</td>
                <td className="py-1 text-gray-600">{u.display_name || "—"}</td>
                <td className="py-1 text-gray-600">{u.user_type || "VDC"}</td>
                <td className="py-1 text-gray-600">{u.email || "—"}</td>
                <td className="py-1">{u.is_active ? "✓" : <span className="text-red-500">off</span>}</td>
                <td className="py-1 flex gap-2">
                  <button onClick={() => editEmail(u)} className="text-primary-600 hover:underline">Edit email</button>
                  <button onClick={() => resetPw(u.id)} className="text-primary-600 hover:underline">Reset pw</button>
                  {u.is_active && (
                    <button onClick={() => deactivate(u.id)} className="text-red-500 hover:underline">Deactivate</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {newResult && (
        <div className="bg-green-50 border border-green-200 rounded p-2 space-y-1 text-xs">
          <p className="font-semibold text-green-800">New user created:</p>
          <p>Username: <span className="font-mono">{newResult.login_username}</span></p>
          <p>Password: <span className="font-mono">{newResult.temp_password}</span></p>
          <button
            onClick={() => navigator.clipboard.writeText(
              `Pancham login:\nUsername: ${newResult.login_username}\nPassword: ${newResult.temp_password}`
            )}
            className="mt-1 rounded border border-green-300 bg-white px-2 py-1 text-green-800 hover:bg-green-100"
          >Copy for WhatsApp</button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 items-end pt-1">
        <div>
          <label className="block text-xs text-gray-500 mb-0.5">Name (optional)</label>
          <input value={newName} onChange={(e) => setNewName(e.target.value)}
            className="border rounded px-2 py-1 text-xs w-36" placeholder="e.g. Sunita" />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-0.5">Username (optional)</label>
          <input value={newUsername} onChange={(e) => setNewUsername(e.target.value)}
            className="border rounded px-2 py-1 text-xs w-36" placeholder="auto-generated" />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-0.5">User Type</label>
          <select value={newUserType} onChange={(e) => setNewUserType(e.target.value)} className="border rounded px-2 py-1 text-xs w-28">
            <option value="VDC">VDC</option>
            <option value="NGO">NGO</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-0.5">Email (optional)</label>
          <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)}
            className="border rounded px-2 py-1 text-xs w-44" placeholder="for password resets" />
        </div>
        <button onClick={addUser} disabled={adding}
          className="bg-primary-700 text-white rounded px-3 py-1 text-xs disabled:opacity-60">
          {adding ? "Adding…" : "+ Add User"}
        </button>
      </div>
    </div>
  );
}

// ── Admin Users Tab ──────────────────────────────────────────────────────────
function AdminUsersTab() {
  const [users, setUsers] = useState([]);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [adding, setAdding] = useState(false);
  const [newResult, setNewResult] = useState(null);

  useEffect(() => { api.listAdminUsers().then(setUsers).catch(() => {}); }, []);

  async function addUser(e) {
    e.preventDefault();
    setAdding(true);
    setNewResult(null);
    try {
      const u = await api.createAdminUser({ login_username: username, display_name: displayName || null, email: email || null });
      setNewResult(u);
      setUsers((prev) => [...prev, u]);
      setUsername("");
      setDisplayName("");
      setEmail("");
    } catch (err) { alert(err.message); }
    finally { setAdding(false); }
  }

  async function resetPw(userId) {
    try {
      const r = await api.resetAdminPassword(userId);
      alert(`New password for ${r.login_username}:\n${r.temp_password}`);
    } catch (err) { alert(err.message); }
  }

  async function editEmail(u) {
    const next = prompt(`Email for ${u.login_username} (used for "forgot password" resets):`, u.email || "");
    if (next === null) return;
    try {
      const updated = await api.updateAdminEmail(u.id, next.trim() || null);
      setUsers((prev) => prev.map((x) => x.id === u.id ? updated : x));
    } catch (err) { alert(err.message); }
  }

  async function deactivate(userId) {
    if (!confirm("Deactivate this admin user?")) return;
    try {
      await api.deactivateAdminUser(userId);
      setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, is_active: false } : u));
    } catch (err) { alert(err.message); }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border p-5">
        <h2 className="font-semibold text-gray-700 mb-4">Add Admin User</h2>
        <form onSubmit={addUser} className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Username</label>
            <input required value={username} onChange={(e) => setUsername(e.target.value)}
              className="border rounded px-3 py-2 text-sm w-44" placeholder="e.g. ramesh" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Display Name (optional)</label>
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)}
              className="border rounded px-3 py-2 text-sm w-44" placeholder="e.g. Ramesh Patil" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Email (optional)</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              className="border rounded px-3 py-2 text-sm w-52" placeholder="for password resets" />
          </div>
          <button type="submit" disabled={adding}
            className="bg-primary-700 text-white rounded px-4 py-2 text-sm disabled:opacity-60">
            {adding ? "Creating…" : "Create Admin User"}
          </button>
        </form>
        {newResult && (
          <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-xl text-sm space-y-2">
            <p className="font-semibold text-green-800">Admin user created — share these credentials securely:</p>
            <p>Username: <span className="font-mono font-semibold">{newResult.login_username}</span></p>
            <p>Password: <span className="font-mono font-semibold">{newResult.temp_password}</span></p>
            <p className="text-xs text-gray-500">User will be prompted to change password on first login.</p>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border p-5">
        <h2 className="font-semibold text-gray-700 mb-3">All Admin Users</h2>
        {users.length === 0 ? (
          <p className="text-sm text-gray-400">No admin users yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-gray-500 border-b">
              <th className="pb-2">Username</th><th className="pb-2">Name</th><th className="pb-2">Email</th>
              <th className="pb-2">Active</th><th className="pb-2"></th>
            </tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b last:border-0">
                  <td className="py-2 font-mono">{u.login_username}</td>
                  <td className="py-2 text-gray-600">{u.display_name || "—"}</td>
                  <td className="py-2 text-gray-600">{u.email || "—"}</td>
                  <td className="py-2">{u.is_active ? <span className="text-green-700">✓</span> : <span className="text-red-400">off</span>}</td>
                  <td className="py-2 flex gap-3">
                    <button onClick={() => editEmail(u)} className="text-xs text-primary-600 hover:underline">Edit email</button>
                    <button onClick={() => resetPw(u.id)} className="text-xs text-primary-600 hover:underline">Reset pw</button>
                    {u.is_active && (
                      <button onClick={() => deactivate(u.id)} className="text-xs text-red-500 hover:underline">Deactivate</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function ProposalsTab() {
  const [proposals, setProposals] = useState([]);
  const [villageMeta, setVillageMeta] = useState({});
  const [selected, setSelected] = useState(null);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [infographicsEnabled, setInfographicsEnabled] = useState(false);
  const [showInfographic, setShowInfographic] = useState(false);

  useEffect(() => {
    api.getInfographicsConfig()
      .then((cfg) => setInfographicsEnabled(Boolean(cfg?.enabled)))
      .catch(() => setInfographicsEnabled(false));
  }, []);

  useEffect(() => {
    setLoading(true);
    setLoadError(null);
    api.listVillages()
      .then((items) => setVillageMeta(Object.fromEntries(items.map((v) => [v.id, v]))))
      .catch(() => {});
    api.listProposals()
      .then(setProposals)
      .catch((err) => setLoadError(err.message || "Failed to load proposals"))
      .finally(() => setLoading(false));
  }, []);

  const selectedVillage = selected ? villageMeta[selected.village_id] : null;

  async function act(action) {
    try {
      await action(selected.id, notes);
      const updated = await api.listProposals();
      setProposals(updated);
      setSelected(updated.find((p) => p.id === selected.id) || null);
    } catch (err) { alert(err.message); }
  }

  async function removeProposal() {
    const ok = window.confirm(
      `Delete the proposal for ${selected.village_name}?\n\n` +
      "This permanently deletes the proposal, its amendments, and the village's project plans (baseline and WIP). " +
      "The village is reset to the start and can submit a new proposal.\n\n" +
      "Status updates, messages, MoUs, funding and evidence are kept. This cannot be undone."
    );
    if (!ok) return;
    try {
      await api.deleteProposal(selected.id);
      setProposals((prev) => prev.filter((p) => p.id !== selected.id));
      setSelected(null);
      setNotes("");
    } catch (err) { alert(err.message); }
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="md:col-span-1 space-y-2">
        {loading && <p className="text-sm text-gray-400">Loading proposals...</p>}
        {loadError && <p className="text-sm text-red-600">Could not load proposals: {loadError}</p>}
        {proposals.map((p) => (
          <button
            key={p.id}
            onClick={() => { setSelected(p); setNotes(""); }}
            className={`w-full min-w-0 text-left p-3 rounded-lg border text-sm
              ${selected?.id === p.id ? "border-primary-600 bg-primary-50" : "bg-white hover:bg-gray-50"}
            `}
          >
            <p className="font-medium break-words whitespace-normal">{p.village_name}</p>
            <p className="text-xs text-gray-500 break-words whitespace-normal">{p.status}</p>
          </button>
        ))}
        {!loading && !loadError && proposals.length === 0 && <p className="text-sm text-gray-400">No proposals yet.</p>}
      </div>
      <div className="md:col-span-2">
        {selected ? (
          <div className="bg-white rounded-xl border p-5 space-y-4">
            <VillageStageTracker stage={selected.stage || "PROPOSAL"} subStatus={selected.sub_status} />
            <h2 className="font-semibold">{selected.village_name}</h2>
            <VillageOrgReadOnly village={selectedVillage} />
            <div className="space-y-3 text-sm">
              <div>
                <span className="text-xs text-gray-500 uppercase tracking-wide">Focus Areas</span>
                <p className="text-gray-800 mt-0.5">
                  {(selected.focus_areas?.length
                    ? Object.keys(FOCUS_AREA_LABELS).filter((c) => selected.focus_areas.includes(c)).map((c) => FOCUS_AREA_LABELS[c]).join(", ")
                    : "—")}
                </p>
              </div>
              <div>
                <span className="text-xs text-gray-500 uppercase tracking-wide">गावाची गरज</span>
                <p className="text-gray-800 whitespace-pre-wrap mt-0.5">{selected.community_context || "—"}</p>
              </div>
              <div>
                <span className="text-xs text-gray-500 uppercase tracking-wide">गावा साठी काय करता येईल</span>
                <p className="text-gray-800 whitespace-pre-wrap mt-0.5">{selected.key_activities || "—"}</p>
              </div>
            </div>
            {VILLAGE_PROFILE_SECTIONS.map((section) => {
              const sectionData = (selectedVillage?.village_profile || {})[section.key] || {};
              return (
                <div key={section.key} className="rounded-lg border bg-gray-50 p-3 space-y-2">
                  <p className="text-sm font-semibold text-gray-700">{section.en}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-sm">
                    {section.fields.map((field) => (
                      <div key={field.key}>
                        <span className="text-xs text-gray-500">{field.en}: </span>
                        <span className="text-gray-800">{sectionData[field.key] || "—"}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
              <textarea className="w-full border rounded px-3 py-2 text-sm h-20" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div className="flex flex-wrap gap-2">
              {selected.status === "SUBMITTED" && <button onClick={() => act(api.reviewProposal)} className="btn-sm bg-blue-600">Mark Under Review</button>}
              {["UNDER_REVIEW", "AMENDED"].includes(selected.status) && (
                <>
                  <button onClick={() => act(api.acceptProposal)} className="btn-sm bg-green-600">Accept</button>
                  <button onClick={() => act(api.requestAmendment)} className="btn-sm bg-yellow-500">Request Amendment</button>
                  <button onClick={() => act(api.declineProposal)} className="btn-sm bg-red-500">Decline</button>
                </>
              )}
              {selected.status === "ACCEPTED" && (
                <>
                  <button onClick={() => act(api.requestAmendment)} className="btn-sm bg-yellow-500">Request Amendment</button>
                  <button onClick={() => act(api.declineProposal)} className="btn-sm bg-red-500">Decline</button>
                </>
              )}
              <ExportDriveButton onExport={() => api.exportProposal(selected.id)} />
              {infographicsEnabled && (
                <button onClick={() => setShowInfographic(true)} className="btn-sm bg-purple-600">Infographics</button>
              )}
              <button onClick={removeProposal} className="btn-sm bg-red-700 ml-auto">Delete Proposal</button>
            </div>
            {showInfographic && (
              <InfographicModal
                key={selected.id}
                title={selected.village_name}
                onGenerate={() => api.generateProposalInfographic(selected.id)}
                onClose={() => setShowInfographic(false)}
              />
            )}
            <VillageChannel villageId={selected.village_id} />
            <EvidencePanel villageId={selected.village_id} />
          </div>
        ) : (
          <div className="bg-white rounded-xl border p-5 text-sm text-gray-400">Select a proposal.</div>
        )}
      </div>
    </div>
  );
}

const DOC_TYPE_LABELS = {
  GRAMSABHA: "Gramsabha Letter",
  PANCHAYAT: "Panchayat Letter",
  MOU: "MoU",
  GPDP: "GPDP",
  OTHER: "Other Document",
};

function EvidencePanel({ villageId }) {
  const [docs, setDocs] = useState([]);

  useEffect(() => {
    api.getVillageEvidence(villageId).then(setDocs).catch(() => {});
  }, [villageId]);

  if (docs.length === 0) return (
    <div className="border-t pt-4">
      <h3 className="text-sm font-semibold text-gray-600 mb-1">Support Evidence</h3>
      <p className="text-xs text-gray-400">No documents uploaded by village.</p>
    </div>
  );

  return (
    <div className="border-t pt-4">
      <h3 className="text-sm font-semibold text-gray-600 mb-3">Support Evidence</h3>
      <div className="space-y-2">
        {docs.map((d) => (
          <div key={d.id} className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 p-3 border rounded-lg bg-gray-50">
            <div className="min-w-0">
              <span className="inline-block text-xs font-medium bg-primary-100 text-primary-700 rounded px-2 py-0.5 mb-1">
                {DOC_TYPE_LABELS[d.doc_type] ?? d.doc_type}
              </span>
              <p className="text-sm text-gray-700 break-words">{d.filename}</p>
              {d.notes && <p className="text-xs text-gray-500 mt-0.5 break-words">{d.notes}</p>}
              <p className="text-xs text-gray-400 mt-0.5">{new Date(d.uploaded_at).toLocaleDateString()}</p>
            </div>
            <a
              href={d.file_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-primary-600 hover:underline shrink-0 self-start sm:self-auto"
            >
              View
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}

function PlansTab() {
  const [plans, setPlans] = useState([]);
  const [villageMeta, setVillageMeta] = useState({});
  const [selected, setSelected] = useState(null);
  const [draftData, setDraftData] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    api.listVillages()
      .then((items) => setVillageMeta(Object.fromEntries(items.map((v) => [v.id, v]))))
      .catch(() => {});
    api.listPlans().then(setPlans).catch(() => {});
  }, []);

  function selectPlan(p) {
    setSelected(p);
    setDraftData(null);
    setError(null);
    setNotes(p?.reviewer_notes || "");
  }

  const frozen = selected?.status === "FROZEN";
  const canEdit = selected && !frozen;

  async function save() {
    if (!draftData) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await api.updatePlan(selected.id, draftData);
      setSelected(updated);
      setPlans((prev) => prev.map((p) => p.id === updated.id ? updated : p));
      setDraftData(null);
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  }

  async function accept() {
    setSaving(true);
    setError(null);
    try {
      await api.acceptPlan(selected.id);
      const updated = await api.listPlans();
      setPlans(updated);
      setSelected(updated.find((x) => x.id === selected.id) || null);
      setDraftData(null);
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  }

  async function requestAmendment() {
    setSaving(true);
    setError(null);
    try {
      const updated = await api.requestPlanAmendment(selected.id, notes);
      setSelected(updated);
      setPlans((prev) => prev.map((p) => p.id === updated.id ? updated : p));
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="md:col-span-1 space-y-2">
        {plans.map((p) => (
          <button key={p.id} onClick={() => selectPlan(p)}
            className={`w-full text-left p-3 rounded-lg border text-sm ${selected?.id === p.id ? "border-primary-600 bg-primary-50" : "bg-white hover:bg-gray-50"}`}>
            <p className="font-medium">{p.village_name}</p>
            <p className="text-xs text-gray-500">{p.status}</p>
          </button>
        ))}
        {plans.length === 0 && <p className="text-sm text-gray-400">No plans submitted.</p>}
      </div>

      <div className="md:col-span-2">
        {selected ? (
          <div className="space-y-4">
            {/* Action panel */}
            <div className="bg-white rounded-xl border p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="font-semibold">{selected.village_name}</h2>
                  <span className={`text-xs rounded px-2 py-0.5 ${frozen ? "bg-gray-100 text-gray-500" : selected.status === "SUBMITTED" ? "bg-green-100 text-green-700" : selected.status === "AMENDMENT_REQUESTED" ? "bg-yellow-100 text-yellow-700" : "bg-blue-100 text-blue-700"}`}>
                    {selected.status === "SUBMITTED" ? "Submitted — awaiting review"
                      : selected.status === "AMENDMENT_REQUESTED" ? "Amendment requested — awaiting village resubmission"
                      : selected.status === "FROZEN" ? "Accepted & Frozen"
                      : selected.status}
                  </span>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {canEdit && draftData && (
                    <button onClick={save} disabled={saving} className="btn-sm bg-primary-700">
                      {saving ? "Saving…" : "Save Edits"}
                    </button>
                  )}
                  <ExportDriveButton onExport={() => api.exportPlan(selected.id)} />
                </div>
              </div>

              {selected.status === "SUBMITTED" && (
                <div className="border-t pt-4 space-y-3">
                  <p className="text-sm font-medium text-gray-700">Review Decision</p>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Notes for village (required if sending back)</label>
                    <textarea
                      className="w-full border rounded px-3 py-2 text-sm h-20"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Describe what the village needs to change before resubmitting…"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={requestAmendment}
                      disabled={saving || !notes.trim()}
                      className="btn-sm bg-yellow-500 disabled:opacity-60"
                    >
                      {saving ? "…" : "Send Back for Revision"}
                    </button>
                    <button onClick={accept} disabled={saving} className="btn-sm bg-green-600">
                      {saving ? "…" : "Accept & Freeze Baseline"}
                    </button>
                  </div>
                  {!notes.trim() && (
                    <p className="text-xs text-gray-400">Enter notes above to enable Send Back</p>
                  )}
                </div>
              )}

              {selected.status === "DRAFT" && (
                <div className="border-t pt-3 text-sm text-gray-500">
                  Village has saved a draft but not yet submitted for review.
                </div>
              )}

              {selected.status === "AMENDMENT_REQUESTED" && selected.reviewer_notes && (
                <div className="border-t pt-3 bg-yellow-50 rounded p-3 text-sm text-yellow-800">
                  <strong>Sent back with notes:</strong> {selected.reviewer_notes}
                </div>
              )}

              {error && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">{error}</div>}
            </div>

            {/* Plan content */}
            <div className="bg-white rounded-xl border p-5">
              <VillageOrgReadOnly village={selected ? villageMeta[selected.village_id] : null} />
              <PlanMilestonesViewer
                plan={{ plan_data: draftData ?? selected.plan_data }}
                readonly={frozen}
                onChange={setDraftData}
              />
            </div>
          </div>
        ) : <div className="bg-white rounded-xl border p-5 text-sm text-gray-400">Select a plan.</div>}
      </div>
    </div>
  );
}

function OrgTab() {
  const [villages, setVillages] = useState([]);
  const [villageId, setVillageId] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    ngo_name: "",
    ngo_contact_name: "",
    ngo_contact_phone: "",
    village_lead_name: "",
    village_lead_phone: "",
    ngo_whatsapp_phone: "",
    vdc_members: Array.from({ length: 5 }, () => ({ name: "", role: "", phone: "" })),
  });

  useEffect(() => {
    api.listVillages().then((data) => {
      setVillages(data);
      if (data.length) setVillageId(data[0].id);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!villageId) return;
    setLoading(true);
    api.getVillageOrg(villageId).then((data) => {
      const members = [...(data.vdc_members || [])]
        .slice(0, 5)
        .map((m) => ({ name: m.name || "", role: m.role || "", phone: m.phone || "" }));
      while (members.length < 5) members.push({ name: "", role: "", phone: "" });
      setForm({
        ngo_name: data.ngo_name || "",
        ngo_contact_name: data.ngo_contact_name || "",
        ngo_contact_phone: data.ngo_contact_phone || "",
        village_lead_name: data.village_lead_name || "",
        village_lead_phone: data.village_lead_phone || "",
        ngo_whatsapp_phone: data.ngo_whatsapp_phone || "",
        vdc_members: members,
      });
    }).catch(() => {}).finally(() => setLoading(false));
  }, [villageId]);

  function updateMember(i, key, value) {
    setForm((prev) => {
      const next = [...prev.vdc_members];
      next[i] = { ...next[i], [key]: value };
      return { ...prev, vdc_members: next };
    });
  }

  async function save() {
    if (!villageId) return;
    setSaving(true);
    try {
      await api.updateVillageOrg(villageId, {
        ngo_name: form.ngo_name,
        ngo_contact_name: form.ngo_contact_name,
        ngo_contact_phone: form.ngo_contact_phone,
        village_lead_name: form.village_lead_name,
        village_lead_phone: form.village_lead_phone,
        ngo_whatsapp_phone: form.ngo_whatsapp_phone,
        vdc_members: form.vdc_members.filter((m) => m.name.trim()),
      });
      alert("Org details saved");
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  const waNumber = (form.ngo_whatsapp_phone || "").replace(/[^\d]/g, "");
  const waLink = waNumber ? `https://wa.me/${waNumber}` : "";

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border p-4 flex items-center gap-3">
        <label className="text-sm font-medium text-gray-600 whitespace-nowrap">Village</label>
        <select
          className="flex-1 border rounded px-3 py-2 text-sm"
          value={villageId}
          onChange={(e) => setVillageId(e.target.value)}
        >
          {villages.map((v) => (
            <option key={v.id} value={v.id}>{v.name} ({v.district})</option>
          ))}
        </select>
      </div>

      {!villageId && (
        <div className="bg-white rounded-xl border p-8 text-sm text-gray-400">No villages available.</div>
      )}

      {villageId && (
        <div className="bg-white rounded-xl border p-5 space-y-5">
          {loading && <p className="text-sm text-gray-400">Loading org details...</p>}
          {!loading && (
            <>
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-gray-700">Organization</h2>
                <div className="flex items-center gap-2">
                  {waLink && (
                    <a href={waLink} target="_blank" rel="noopener noreferrer" className="btn-sm bg-green-600">
                      WhatsApp NGO
                    </a>
                  )}
                  <button onClick={save} disabled={saving} className="btn-sm bg-primary-700 disabled:opacity-60">
                    {saving ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>

              <div className="rounded-lg border bg-gray-50 p-3 text-sm text-gray-700 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Village Lead</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      className="border rounded px-3 py-2 text-sm"
                      placeholder="Lead name"
                      value={form.village_lead_name}
                      onChange={(e) => setForm((p) => ({ ...p, village_lead_name: e.target.value }))}
                    />
                    <input
                      className="border rounded px-3 py-2 text-sm"
                      placeholder="Lead contact"
                      value={form.village_lead_phone}
                      onChange={(e) => setForm((p) => ({ ...p, village_lead_phone: e.target.value }))}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">NGO</label>
                  <input
                    className="w-full border rounded px-3 py-2 text-sm"
                    value={form.ngo_name}
                    onChange={(e) => setForm((p) => ({ ...p, ngo_name: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Contact</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      className="border rounded px-3 py-2 text-sm"
                      placeholder="Contact person"
                      value={form.ngo_contact_name}
                      onChange={(e) => setForm((p) => ({ ...p, ngo_contact_name: e.target.value }))}
                    />
                    <input
                      className="border rounded px-3 py-2 text-sm"
                      placeholder="Contact phone"
                      value={form.ngo_contact_phone}
                      onChange={(e) => setForm((p) => ({ ...p, ngo_contact_phone: e.target.value }))}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-gray-600 mb-1">WhatsApp Phone</label>
                  <input className="w-full border rounded px-3 py-2 text-sm" value={form.ngo_whatsapp_phone}
                    onChange={(e) => setForm((p) => ({ ...p, ngo_whatsapp_phone: e.target.value }))}
                    placeholder="e.g. 919876543210"
                  />
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-2">VDC Members (up to 5)</h3>
                <div className="space-y-2">
                  {form.vdc_members.map((m, i) => (
                    <div key={i} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        className="border rounded px-3 py-2 text-sm"
                        placeholder={`Member ${i + 1} Name`}
                        value={m.name}
                        onChange={(e) => updateMember(i, "name", e.target.value)}
                      />
                      <input
                        className="border rounded px-3 py-2 text-sm"
                        placeholder="Role"
                        value={m.role}
                        onChange={(e) => updateMember(i, "role", e.target.value)}
                      />
                      <input
                        className="border rounded px-3 py-2 text-sm"
                        placeholder="Phone"
                        value={m.phone}
                        onChange={(e) => updateMember(i, "phone", e.target.value)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MouTab() {
  const [villages, setVillages] = useState([]);
  const [villageId, setVillageId] = useState("");
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [uploadingId, setUploadingId] = useState(null);
  const [records, setRecords] = useState([]);

  useEffect(() => {
    api.listVillages().then((data) => {
      setVillages(data);
      if (data.length) setVillageId(data[0].id);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!villageId) return;
    setLoading(true);
    api.listVillageMou(villageId).then((data) => {
      setRecords(data.map((item) => ({
        ...item,
        terms: item.terms || "",
        admin_notes: item.admin_notes || "",
        expiry_date: item.expiry_date || "",
        sent_date: item.sent_date || "",
        signed_date: item.signed_date || "",
      })));
    }).catch(() => setRecords([])).finally(() => setLoading(false));
  }, [villageId]);

  function updateRecord(id, key, value) {
    setRecords((prev) => prev.map((item) => item.id === id ? { ...item, [key]: value } : item));
  }

  async function addMou() {
    if (!villageId) return;
    setCreating(true);
    try {
      const created = await api.createVillageMou(villageId, {});
      setRecords((prev) => [...prev, { ...created, terms: "", admin_notes: "", expiry_date: "", sent_date: "", signed_date: "" }]);
    } catch (err) { alert(err.message); }
    finally { setCreating(false); }
  }

  async function saveMou(id) {
    const current = records.find((item) => item.id === id);
    if (!current) return;
    setSavingId(id);
    try {
      const updated = await api.updateVillageMou(villageId, id, {
        terms: current.terms,
        admin_notes: current.admin_notes,
        expiry_date: current.expiry_date || null,
        status: current.status,
      });
      setRecords((prev) => prev.map((item) => item.id === id ? {
        ...updated,
        terms: updated.terms || "",
        admin_notes: updated.admin_notes || "",
        expiry_date: updated.expiry_date || "",
        sent_date: updated.sent_date || "",
        signed_date: updated.signed_date || "",
      } : item));
    } catch (err) { alert(err.message); }
    finally { setSavingId(null); }
  }

  async function deleteMou(id) {
    if (!window.confirm("Delete this draft MoU? This cannot be undone.")) return;
    try {
      await api.deleteVillageMou(villageId, id);
      setRecords((prev) => prev.filter((item) => item.id !== id));
    } catch (err) { alert(err.message); }
  }

  async function uploadDraft(id, file) {
    setUploadingId(id);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const updated = await api.uploadMouDraftDocument(villageId, id, fd);
      setRecords((prev) => prev.map((item) => item.id === id ? { ...item, draft_document_filename: updated.draft_document_filename } : item));
    } catch (err) { alert(err.message); }
    finally { setUploadingId(null); }
  }

  async function download(fn, filenameFallback) {
    try {
      const { blob, filename } = await fn();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename || filenameFallback;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) { alert("Download failed: " + err.message); }
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border p-4 flex items-center gap-3">
        <label className="text-sm font-medium text-gray-600 whitespace-nowrap">Village</label>
        <select className="flex-1 border rounded px-3 py-2 text-sm" value={villageId} onChange={(e) => setVillageId(e.target.value)}>
          {villages.map((v) => (
            <option key={v.id} value={v.id}>{v.name} ({v.district})</option>
          ))}
        </select>
        <button onClick={addMou} disabled={creating || !villageId} className="btn-sm bg-primary-700 disabled:opacity-60 shrink-0">
          {creating ? "Adding..." : "+ New MoU"}
        </button>
      </div>

      {loading && <p className="text-sm text-gray-400">Loading MoU records...</p>}
      {!loading && records.length === 0 && <p className="text-sm text-gray-400">No MoU records yet for this village.</p>}

      {!loading && records.map((mou) => (
        <div key={mou.id} className="bg-white rounded-xl border p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Status</span>
              <select
                className="border rounded px-2 py-1.5 text-sm"
                value={mou.status}
                onChange={(e) => updateRecord(mou.id, "status", e.target.value)}
              >
                {MOU_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-2">
              {mou.status === "DRAFT" && (
                <button onClick={() => deleteMou(mou.id)} className="btn-sm bg-red-600 hover:bg-red-700 text-white text-xs">Delete</button>
              )}
              <button onClick={() => saveMou(mou.id)} disabled={savingId === mou.id} className="btn-sm bg-primary-700 disabled:opacity-60 text-xs">
                {savingId === mou.id ? "Saving..." : "Save"}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Terms</label>
            <textarea
              className="w-full border rounded px-3 py-2 text-sm h-28"
              value={mou.terms}
              onChange={(e) => updateRecord(mou.id, "terms", e.target.value)}
              placeholder="Summarize the agreement terms for this village"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Sent Date</label>
              <input type="date" className="w-full border rounded px-3 py-2 text-sm bg-gray-50" value={mou.sent_date} readOnly />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Signed Date</label>
              <input type="date" className="w-full border rounded px-3 py-2 text-sm bg-gray-50" value={mou.signed_date} readOnly />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Expiry Date</label>
              <input type="date" className="w-full border rounded px-3 py-2 text-sm" value={mou.expiry_date} onChange={(e) => updateRecord(mou.id, "expiry_date", e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-lg border bg-gray-50 p-3 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Draft Document (from Admin)</p>
              {mou.draft_document_filename ? (
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-gray-700 truncate">{mou.draft_document_filename}</span>
                  <button
                    type="button"
                    onClick={() => download(() => api.downloadMouDraftDocument(villageId, mou.id), mou.draft_document_filename)}
                    className="btn-sm bg-gray-500 shrink-0 text-xs"
                  >
                    Download
                  </button>
                </div>
              ) : (
                <p className="text-xs text-gray-400">No draft document uploaded.</p>
              )}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                  className="hidden"
                  disabled={uploadingId === mou.id}
                  onChange={(e) => { if (e.target.files?.[0]) uploadDraft(mou.id, e.target.files[0]); }}
                />
                <span className={`btn-sm ${uploadingId === mou.id ? "bg-gray-400" : "bg-primary-700"} text-xs`}>
                  {uploadingId === mou.id ? "Uploading…" : mou.draft_document_filename ? "Replace Draft" : "Upload Draft"}
                </span>
              </label>
            </div>

            <div className="rounded-lg border bg-gray-50 p-3 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Signed Document (from Village)</p>
              {mou.signed_document_filename ? (
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-gray-700 truncate">{mou.signed_document_filename}</span>
                  <button
                    type="button"
                    onClick={() => download(() => api.downloadMouSignedDocument(villageId, mou.id), mou.signed_document_filename)}
                    className="btn-sm bg-gray-500 shrink-0 text-xs"
                  >
                    Download
                  </button>
                </div>
              ) : (
                <p className="text-xs text-gray-400">Village has not uploaded a signed copy yet.</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Admin Notes</label>
              <textarea className="w-full border rounded px-3 py-2 text-sm h-20" value={mou.admin_notes} onChange={(e) => updateRecord(mou.id, "admin_notes", e.target.value)} placeholder="Admin-only note" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Village Notes</label>
              <textarea className="w-full border rounded px-3 py-2 text-sm h-20 bg-gray-50" value={mou.village_notes || ""} readOnly placeholder="Village note will appear here" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function FundingTab() {
  const [villages, setVillages] = useState([]);
  const [villageId, setVillageId] = useState("");
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [savingRoundId, setSavingRoundId] = useState(null);
  const [rounds, setRounds] = useState([]);
  const [currency, setCurrency] = useState("USD");
  const [rate, setRate] = useState(84);
  const [liveRateLoading, setLiveRateLoading] = useState(false);
  const [liveRateUpdatedAt, setLiveRateUpdatedAt] = useState("");

  useEffect(() => {
    api.listVillages().then((data) => {
      setVillages(data);
      if (data.length) setVillageId(data[0].id);
    }).catch(() => {});
  }, []);

  async function refreshLiveRate() {
    setLiveRateLoading(true);
    try {
      const res = await fetch("https://open.er-api.com/v6/latest/USD");
      if (!res.ok) throw new Error("Failed to fetch live exchange rate");
      const data = await res.json();
      const inr = Number(data?.rates?.INR);
      if (!Number.isFinite(inr) || inr <= 0) throw new Error("Invalid live exchange rate");
      setRate(inr);
      setLiveRateUpdatedAt(data?.time_last_update_utc || new Date().toUTCString());
    } catch {
      // Keep current manual rate when live fetch fails.
    } finally {
      setLiveRateLoading(false);
    }
  }

  useEffect(() => {
    refreshLiveRate();
  }, []);

  useEffect(() => {
    if (!villageId) return;
    setLoading(true);
    api.listVillageFundingRounds(villageId).then((data) => {
      setRounds(data.map((item) => ({
        ...item,
        funding_sent_date: item.funding_sent_date || "",
        funding_received_date: item.funding_received_date || "",
        funding_amount: item.funding_amount != null ? String(item.funding_amount) : "",
        admin_funding_note: item.admin_funding_note || item.funding_status_note || "",
        village_funding_note: item.village_funding_note || item.funding_status_note || "",
        funding_received_message: item.funding_received_message || "",
        funding_received_by_username: item.funding_received_by_username || "",
        funding_received_by_ngo_lead_name: item.funding_received_by_ngo_lead_name || "",
      })));
    }).catch(() => {}).finally(() => setLoading(false));
  }, [villageId]);

  async function addRound() {
    if (!villageId) return;
    setCreating(true);
    console.log("[AdminFunding] creating round for villageId:", villageId, "village name:", villages.find(v => v.id === villageId)?.name);
    try {
      const created = await api.createVillageFundingRound(villageId, {});
      setRounds((prev) => [...prev, {
        ...created,
        funding_sent_date: created.funding_sent_date || "",
        funding_received_date: created.funding_received_date || "",
        funding_amount: created.funding_amount != null ? String(created.funding_amount) : "",
        admin_funding_note: created.admin_funding_note || created.funding_status_note || "",
        village_funding_note: created.village_funding_note || created.funding_status_note || "",
        funding_received_message: created.funding_received_message || "",
        funding_received_by_username: created.funding_received_by_username || "",
        funding_received_by_ngo_lead_name: created.funding_received_by_ngo_lead_name || "",
      }]);
    } catch (err) {
      alert(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function deleteRound(roundId) {
    if (!villageId) return;
    const current = rounds.find((item) => item.id === roundId);
    if (!current) return;
    const hasReceivedInformation = Boolean(current.funding_received_date) || Boolean((current.funding_received_message || "").trim());
    if (hasReceivedInformation) {
      alert("This funding round already has received information and cannot be deleted.");
      return;
    }
    if (!window.confirm(`Delete Round ${current.round_number}? This cannot be undone.`)) return;
    try {
      await api.deleteVillageFundingRound(villageId, roundId);
      setRounds((prev) => prev.filter((item) => item.id !== roundId));
    } catch (err) {
      alert(err.message);
    }
  }

  function updateRound(roundId, key, value) {
    setRounds((prev) => prev.map((item) => item.id === roundId ? { ...item, [key]: value } : item));
  }

  function formatAmountForDisplay(amount) {
    if (amount === "" || amount == null) return "";
    const value = parseLocaleNumber(amount);
    if (!Number.isFinite(value)) return amount; // pass through mid-entry strings as-is
    const display = currency === "USD" ? value / rate : value;
    // Show up to 2 decimal places but strip trailing zeros so 84000 shows as "84000" not "84000.00"
    return parseFloat(display.toFixed(2)).toString();
  }

  function parseDisplayAmount(inputValue) {
    if (inputValue === "" || inputValue == null) return "";
    const value = parseLocaleNumber(inputValue);
    if (!Number.isFinite(value)) return "";
    if (currency === "USD") return String(Math.round(value * rate * 100) / 100);
    return String(value);
  }

  async function downloadReceipt(round) {
    try {
      const { blob, filename } = await api.downloadVillageReceipt(villageId, round.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename || round.receipt_filename || "receipt";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert("Download failed: " + err.message);
    }
  }

  async function saveRound(roundId) {
    if (!villageId) return;
    const current = rounds.find((item) => item.id === roundId);
    if (!current) return;
    setSavingRoundId(roundId);
    try {
      const updated = await api.updateVillageFundingRound(villageId, roundId, {
        funding_sent_date: current.funding_sent_date || null,
        funding_amount: current.funding_amount === "" ? null : parseLocaleNumber(current.funding_amount),
        admin_funding_note: current.admin_funding_note,
        village_funding_note: current.village_funding_note,
        funding_received_message: current.funding_received_message,
      });
      setRounds((prev) => prev.map((item) => item.id === roundId ? {
        ...updated,
        funding_sent_date: updated.funding_sent_date || "",
        funding_received_date: updated.funding_received_date || "",
        funding_amount: updated.funding_amount != null ? String(updated.funding_amount) : "",
        admin_funding_note: updated.admin_funding_note || updated.funding_status_note || "",
        village_funding_note: updated.village_funding_note || updated.funding_status_note || "",
        funding_received_message: updated.funding_received_message || "",
        funding_received_by_username: updated.funding_received_by_username || "",
        funding_received_by_ngo_lead_name: updated.funding_received_by_ngo_lead_name || "",
      } : item));
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingRoundId(null);
    }
  }

  const totalFunding = rounds.reduce((sum, item) => sum + (parseLocaleNumber(item.funding_amount) || 0), 0);
  const totalFundingDisplay = currency === "USD"
    ? formatEnglishNumber(totalFunding / rate, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : formatEnglishNumber(totalFunding, { maximumFractionDigits: 2 });

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border p-4 flex items-center gap-3">
        <label className="text-sm font-medium text-gray-600 whitespace-nowrap">Village</label>
        <select
          className="flex-1 border rounded px-3 py-2 text-sm"
          value={villageId}
          onChange={(e) => setVillageId(e.target.value)}
        >
          {villages.map((v) => (
            <option key={v.id} value={v.id}>{v.name} ({v.district})</option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-xl border p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-2">
            <p className="text-xs text-gray-500">Total Funding</p>
            <p className="text-2xl font-semibold text-gray-800">{currency === "USD" ? "$" : "₹"} {totalFundingDisplay}</p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex rounded-xl border border-primary-100 overflow-hidden text-sm bg-white">
                <button
                  type="button"
                  onClick={() => setCurrency("USD")}
                  className={`px-3 py-1.5 ${currency === "USD" ? "bg-primary-700 text-white" : "text-gray-600 hover:bg-gray-50"}`}
                >
                  USD
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency("INR")}
                  className={`px-3 py-1.5 ${currency === "INR" ? "bg-primary-700 text-white" : "text-gray-600 hover:bg-gray-50"}`}
                >
                  INR
                </button>
              </span>
              <span className="inline-flex items-center gap-1.5 text-sm text-gray-600">
                $1 = ₹
                <input
                  type="text"
                  inputMode="decimal"
                  value={rate}
                  onChange={(e) => setRate(parseLocaleNumber(e.target.value) || 1)}
                  className="w-24 border rounded px-2 py-1 text-right"
                />
                <button
                  type="button"
                  onClick={refreshLiveRate}
                  disabled={liveRateLoading}
                  className="px-2 py-1 rounded border text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                >
                  {liveRateLoading ? "Loading..." : "Use Live"}
                </button>
              </span>
              {liveRateUpdatedAt && (
                <span className="text-xs text-gray-500">Live rate updated: {liveRateUpdatedAt}</span>
              )}
            </div>
          </div>
          <button onClick={addRound} disabled={creating || !villageId} className="btn-sm bg-primary-700 disabled:opacity-60">
            {creating ? "Adding..." : "Add Funding Round"}
          </button>
        </div>
        {loading && <p className="text-sm text-gray-400">Loading funding rounds...</p>}
        {!loading && rounds.length === 0 && <p className="text-sm text-gray-400">No funding rounds yet.</p>}
        {!loading && rounds.map((round) => (
          <div key={round.id} className="rounded-xl border p-4 space-y-4 bg-gray-50">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold text-gray-700">Round {round.round_number}</h3>
              <div className="flex items-center gap-2">
                {!round.funding_received_date && !(round.funding_received_message || "").trim() && (
                  <button onClick={() => deleteRound(round.id)} className="btn-sm bg-red-600 hover:bg-red-700 text-white">
                    Delete
                  </button>
                )}
                <button onClick={() => saveRound(round.id)} disabled={savingRoundId === round.id} className="btn-sm bg-primary-700 disabled:opacity-60">
                  {savingRoundId === round.id ? "Saving..." : "Save Round"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg border bg-white p-3 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Sender (Admin)</p>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Funding Sent Date</label>
                  <input type="date" className="w-full border rounded px-3 py-2 text-sm" value={round.funding_sent_date} onChange={(e) => updateRound(round.id, "funding_sent_date", e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Funding Amount</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    className="w-full border rounded px-3 py-2 text-sm"
                    value={formatAmountForDisplay(round.funding_amount)}
                    onChange={(e) => updateRound(round.id, "funding_amount", parseDisplayAmount(e.target.value))}
                    placeholder={currency === "USD" ? "Enter amount in USD" : "Enter amount in INR"}
                  />
                </div>
              </div>

              <div className="rounded-lg border bg-white p-3 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Receiver (Village)</p>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Funding Received Date</label>
                  <input type="date" className="w-full border rounded px-3 py-2 text-sm bg-gray-50" value={round.funding_received_date} readOnly />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Received Message for Audit</label>
                  <textarea className="w-full border rounded px-3 py-2 text-sm h-24 bg-gray-50" value={round.funding_received_message} readOnly placeholder="Village audit message will appear here" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Received By (Village User)</label>
                  <input className="w-full border rounded px-3 py-2 text-sm bg-gray-50" value={round.funding_received_by_username} readOnly placeholder="Village username will appear here" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">NGO Lead Name</label>
                  <input className="w-full border rounded px-3 py-2 text-sm bg-gray-50" value={round.funding_received_by_ngo_lead_name} readOnly placeholder="NGO lead name from village org profile" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Receipt Document</label>
                  {round.receipt_filename ? (
                    <div className="flex items-center gap-3">
                      <span className="text-sm text-gray-700 truncate">{round.receipt_filename}</span>
                      <button
                        type="button"
                        onClick={() => downloadReceipt(round)}
                        className="btn-sm bg-gray-500 shrink-0 text-xs"
                      >
                        Download
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-gray-400">No receipt uploaded by village.</p>
                  )}
                </div>
              </div>
            </div>

            <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Admin Funding Note</label>
                <textarea className="w-full border rounded px-3 py-2 text-sm h-24 bg-white" value={round.admin_funding_note} onChange={(e) => updateRound(round.id, "admin_funding_note", e.target.value)} placeholder="Admin-only note" />
                <label className="block text-xs font-medium text-gray-600 mb-1">Village Funding Note</label>
                <textarea className="w-full border rounded px-3 py-2 text-sm h-24 bg-gray-50" value={round.village_funding_note} readOnly placeholder="Village note will appear here" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatusTab() {
  const [villages, setVillages] = useState([]);
  const [villageId, setVillageId] = useState("");
  const [updates, setUpdates] = useState([]);
  const [openThread, setOpenThread] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => { api.listVillages().then(setVillages).catch(() => {}); }, []);

  useEffect(() => {
    if (!villageId) { setUpdates([]); return; }
    setLoading(true);
    api.listStatusUpdates(villageId).then(setUpdates).catch(() => {}).finally(() => setLoading(false));
  }, [villageId]);

  async function togglePublish(u) {
    try {
      if (u.is_published) await api.unpublishUpdate(u.id);
      else await api.publishUpdate(u.id);
      setUpdates((prev) => prev.map((x) => x.id === u.id ? { ...x, is_published: !x.is_published } : x));
    } catch (err) { alert(err.message); }
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border p-4 flex items-center gap-3">
        <label className="text-sm font-medium text-gray-600 whitespace-nowrap">Village</label>
        <select
          className="flex-1 border rounded px-3 py-2 text-sm"
          value={villageId}
          onChange={(e) => { setVillageId(e.target.value); setOpenThread(null); }}
        >
          <option value="">— select a village —</option>
          {villages.map((v) => (
            <option key={v.id} value={v.id}>{v.name} ({v.district})</option>
          ))}
        </select>
      </div>

      {villageId && (
        <div className="overflow-y-auto max-h-[calc(100vh-220px)] space-y-4 pr-1">
          <VillageOrgReadOnly village={villages.find((v) => v.id === villageId)} />
          {loading && <p className="text-sm text-gray-400 text-center py-6">Loading…</p>}
          {!loading && updates.length === 0 && (
            <p className="text-sm text-gray-400 text-center py-6">No status posts from this village yet.</p>
          )}
          {updates.map((u) => (
            <div key={u.id} className="bg-white rounded-xl border p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-400">
                  {new Date(u.submitted_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                </span>
                <div className="flex items-center gap-2">
                  {u.is_published && (
                    <span className="text-xs text-green-600 font-medium bg-green-50 px-2 py-0.5 rounded">Published</span>
                  )}
                  <button
                    onClick={() => togglePublish(u)}
                    className={`btn-sm ${u.is_published ? "bg-gray-400" : "bg-green-600"}`}
                  >
                    {u.is_published ? "Unpublish" : "Publish to Donor"}
                  </button>
                </div>
              </div>

              {u.milestone_ref && (
                <span className="inline-block text-xs font-medium bg-primary-50 text-primary-700 border border-primary-200 rounded px-2 py-0.5">
                  {u.milestone_ref}
                </span>
              )}

              {(u.media_files || []).map((m) => (
                m.media_type === "PHOTO"
                  ? <img key={m.id} src={m.file_url} alt="" className="w-full rounded" />
                  : <video key={m.id} src={m.file_url} controls className="w-full rounded" />
              ))}

              {u.description && <RichText text={u.description} />}

              <button
                onClick={() => setOpenThread(openThread === u.id ? null : u.id)}
                className="text-xs text-primary-600 hover:underline"
              >
                {openThread === u.id ? "Hide thread" : "View thread"}
              </button>
              {openThread === u.id && <Thread updateId={u.id} />}
            </div>
          ))}
        </div>
      )}

      {!villageId && (
        <div className="bg-white rounded-xl border p-8 text-center text-sm text-gray-400">
          Select a village to view status updates.
        </div>
      )}
    </div>
  );
}

const FOCUS_AREA_LABELS = {
  HEALTH: "Health",
  EDUCATION: "Education",
  ENVIRONMENT: "Environment",
  INCOME_GENERATION: "Income Generation",
  WOMENS_EMPOWERMENT: "Women's Empowerment",
};

function OrgRow({ label, value }) {
  if (!value) return null;
  return <p><span className="font-medium">{label}:</span> {value}</p>;
}

function VillageOrgReadOnly({ village }) {
  if (!village) return null;
  return (
    <div className="space-y-3">
      <div className="rounded-lg border bg-gray-50 p-3 text-sm text-gray-700 space-y-1">
        <p className="font-semibold text-gray-800 mb-1">NGO Partner</p>
        <OrgRow label="NGO Name" value={village.ngo_name} />
        <OrgRow label="FCRA Number" value={village.fcra_number} />
        <OrgRow label="FCRA Expiry" value={village.fcra_expiry_date} />
        <OrgRow label="NGO Lead" value={village.ngo_contact_name} />
        <OrgRow label="NGO Lead Phone" value={village.ngo_contact_phone} />
        <OrgRow label="WhatsApp" value={village.ngo_whatsapp_phone} />
        <OrgRow label="FCRA Bank Account" value={village.bank_account_number} />
        <OrgRow label="IFSC Code" value={village.ifsc_code} />
      </div>
      <div className="rounded-lg border bg-gray-50 p-3 text-sm text-gray-700 space-y-1">
        <p className="font-semibold text-gray-800 mb-1">Village</p>
        <OrgRow label="Name" value={village.name} />
        <OrgRow label="District" value={village.district} />
        <OrgRow label="Taluka" value={village.taluka} />
        <OrgRow label="Village Lead" value={village.village_lead_name} />
        <OrgRow label="Phone" value={village.village_lead_phone} />
      </div>
    </div>
  );
}

function AnubhavTab() {
  return <AnubhavFeed api={api} />;
}
