import { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  AlertCircle, CheckCircle2, Crown, Mail, RefreshCw, Search,
  ShieldCheck, Trash2, UserPlus, Users, X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import "./Phase7.css";

const initials = (name = "") =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || "").join("") || "U";

function MemberAvatar({ name, owner }) {
  return (
    <span className={`rg7-avatar ${owner ? "is-owner" : ""}`}>
      {initials(name)}
    </span>
  );
}

export default function OrganizationMembers() {
  const { selectedOrganization } = useOutletContext();
  const { user } = useAuth();
  const [members, setMembers] = useState([]);
  const [email, setEmail] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const organizationId = selectedOrganization?.id;

  const load = useCallback(async () => {
    if (!organizationId) {
      setMembers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get(`/organizations/${organizationId}/members`);
      setMembers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load organization members.");
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => { load(); }, [load]);

  const currentMembership = members.find((member) => Number(member.id) === Number(user?.id));
  const isOwner = currentMembership?.membership_role === "owner";

  const filteredMembers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return members;
    return members.filter((member) =>
      `${member.full_name || ""} ${member.email || ""} ${member.membership_role || ""}`.toLowerCase().includes(query)
    );
  }, [members, search]);

  async function addMember(event) {
    event.preventDefault();
    if (!organizationId || saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await api.post(`/organizations/${organizationId}/members`, { email: email.trim().toLowerCase() });
      setEmail("");
      setShowAddForm(false);
      setMessage("Existing business user added successfully.");
      await load();
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to add member.");
    } finally {
      setSaving(false);
    }
  }

  async function removeMember(member) {
    if (!organizationId || removingId !== null) return;
    const confirmed = window.confirm(`Remove ${member.full_name || member.email} from this organization?`);
    if (!confirmed) return;
    setRemovingId(member.id);
    setError("");
    setMessage("");
    try {
      await api.delete(`/organizations/${organizationId}/members/${member.id}`);
      setMessage(`${member.full_name || "Member"} was removed from the organization.`);
      await load();
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to remove member.");
    } finally {
      setRemovingId(null);
    }
  }

  if (!selectedOrganization) {
    return <main className="rg7-page"><div className="rg7-empty-state"><Users size={25}/><h2>Select an organization</h2><p>Choose a workspace to manage its members.</p></div></main>;
  }

  return (
    <main className="rg7-page">
      <header className="rg7-page-header">
        <div>
          <span className="rg7-kicker">WORKSPACE SETTINGS / ACCESS</span>
          <h1>Team management</h1>
          <p>Manage who can access <strong>{selectedOrganization.name}</strong>.</p>
        </div>
        <button className="rg7-button rg7-button-secondary" type="button" onClick={load} disabled={loading}>
          <RefreshCw size={15} className={loading ? "rg7-spin" : ""}/> Refresh
        </button>
      </header>

      {error && <div className="rg7-alert is-error" role="alert"><AlertCircle size={17}/><span>{error}</span><button type="button" onClick={()=>setError("")} aria-label="Dismiss error"><X size={16}/></button></div>}
      {message && <div className="rg7-alert is-success" role="status"><CheckCircle2 size={17}/><span>{message}</span><button type="button" onClick={()=>setMessage("")} aria-label="Dismiss message"><X size={16}/></button></div>}

      <section className="rg7-team-hero">
        <div className="rg7-team-hero-icon"><Users size={23}/></div>
        <div className="rg7-team-hero-copy">
          <span>TEAM DIRECTORY</span>
          <strong>{members.length} {members.length === 1 ? "member" : "members"}</strong>
          <small>People with access to this organization</small>
        </div>
        {isOwner && <button className="rg7-button rg7-button-primary" type="button" onClick={()=>{setError("");setMessage("");setShowAddForm((v)=>!v);}}>
          {showAddForm ? <X size={16}/> : <UserPlus size={16}/>} {showAddForm ? "Close" : "Add member"}
        </button>}
      </section>

      {showAddForm && isOwner && (
        <section className="rg7-panel rg7-add-panel">
          <div className="rg7-panel-heading">
            <div><span className="rg7-eyebrow">ADD TO WORKSPACE</span><h2>Invite an existing account</h2><p>The person must already have a ReviewGuard AI business account.</p></div>
          </div>
          <form className="rg7-add-form" onSubmit={addMember}>
            <label className="rg7-field"><span>Business account email</span><div className="rg7-input-wrap"><Mail size={16}/><input type="email" required value={email} onChange={(e)=>setEmail(e.target.value)} placeholder="member@example.com" autoComplete="email"/></div></label>
            <button className="rg7-button rg7-button-primary" type="submit" disabled={saving || !email.trim()}>{saving ? <RefreshCw size={15} className="rg7-spin"/> : <UserPlus size={15}/>} {saving ? "Adding member…" : "Add to organization"}</button>
          </form>
          <p className="rg7-form-hint">This action adds an existing user immediately. It does not send an email invitation.</p>
        </section>
      )}

      <section className="rg7-panel">
        <div className="rg7-panel-heading rg7-members-heading">
          <div><span className="rg7-eyebrow">MEMBERS</span><h2>Organization members</h2><p>Review member details and organization access roles.</p></div>
          <label className="rg7-search"><Search size={15}/><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Search members"/></label>
        </div>

        <div className="rg7-member-table-head"><span>MEMBER</span><span>ROLE</span><span>JOINED</span><span>ACCESS</span></div>
        {loading ? (
          <div className="rg7-member-loading"><i/><i/><i/></div>
        ) : filteredMembers.length ? (
          <div className="rg7-member-list">
            {filteredMembers.map((member) => {
              const owner = member.membership_role === "owner";
              const self = Number(member.id) === Number(user?.id);
              const joined = member.joined_at ? new Date(member.joined_at).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"}) : "—";
              return <article className="rg7-member-row" key={member.id}>
                <div className="rg7-member-identity">
                  <MemberAvatar name={member.full_name} owner={owner}/>
                  <div><strong>{member.full_name || "Unnamed user"} {self && <em>You</em>}</strong><span>{member.email}</span></div>
                </div>
                <div className="rg7-member-role"><span className={`rg7-role-badge ${owner?"is-owner":"is-member"}`}>{owner ? <Crown size={12}/> : <ShieldCheck size={12}/>} {owner?"Owner":"Member"}</span></div>
                <div className="rg7-member-joined">{joined}</div>
                <div className="rg7-member-access">
                  <span className="rg7-access-status"><i/> Active</span>
                  {isOwner && !owner && <button type="button" className="rg7-icon-button is-danger" onClick={()=>removeMember(member)} disabled={removingId===member.id} aria-label={`Remove ${member.full_name}`} title="Remove member">
                    {removingId===member.id ? <RefreshCw size={16} className="rg7-spin"/> : <Trash2 size={16}/>}
                  </button>}
                </div>
              </article>;
            })}
          </div>
        ) : (
          <div className="rg7-empty-state"><Search size={22}/><h3>{members.length ? "No matching members" : "No members found"}</h3><p>{members.length ? "Try another name or email address." : "Members added to this organization will appear here."}</p></div>
        )}
        <div className="rg7-list-footer"><span>Showing {filteredMembers.length} of {members.length} members</span><span><i/> Organization access is active</span></div>
      </section>

      <div className="rg7-info-note"><ShieldCheck size={16}/><p><strong>Role and permission policy</strong> Owners can add and remove existing business users. Members have organization access. Role editing and email-based pending invitations are not currently supported by the backend.</p></div>
    </main>
  );
}
