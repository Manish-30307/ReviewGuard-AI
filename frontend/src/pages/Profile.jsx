import { useEffect, useState } from "react";
import {
  AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, LockKeyhole,
  Mail, Save, ShieldCheck, UserRound, X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import "./Phase7.css";

const initialState = (user) => ({
  fullName: user?.full_name || "",
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
});

export default function Profile() {
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState(() => initialState(user));
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setForm((current) => ({ ...current, fullName: user?.full_name || "" }));
  }, [user?.full_name]);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
    setMessage("");
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setError("");
    setMessage("");

    const name = form.fullName.trim();
    if (name.length < 2) {
      setError("Full name must contain at least 2 characters.");
      return;
    }
    if (form.newPassword && !form.currentPassword) {
      setError("Enter your current password to set a new password.");
      return;
    }
    if (form.newPassword && form.newPassword !== form.confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    if (form.newPassword && !/(?=.*[A-Za-z])(?=.*\d).{10,128}/.test(form.newPassword)) {
      setError("New password must be 10–128 characters and include at least one letter and one number.");
      return;
    }

    const payload = {};
    if (name !== (user?.full_name || "")) payload.full_name = name;
    if (form.newPassword) {
      payload.current_password = form.currentPassword;
      payload.new_password = form.newPassword;
    }
    if (!Object.keys(payload).length) {
      setError("There are no changes to save.");
      return;
    }

    setSaving(true);
    try {
      await updateProfile(payload);
      setForm((current) => ({ ...current, currentPassword: "", newPassword: "", confirmPassword: "" }));
      setMessage("Your profile has been updated successfully.");
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to update your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const displayName = user?.full_name || "ReviewGuard user";
  const role = user?.role === "business" ? "Business account" : "Customer account";

  return (
    <main className="rg7-page rg7-profile-page">
      <header className="rg7-page-header">
        <div><span className="rg7-kicker">ACCOUNT SETTINGS / PERSONAL</span><h1>My profile</h1><p>Manage your account details and keep your sign-in credentials secure.</p></div>
      </header>

      <section className="rg7-profile-banner">
        <div className="rg7-profile-avatar">{displayName.trim().split(/\s+/).slice(0,2).map((p)=>p[0]?.toUpperCase()).join("") || "U"}</div>
        <div className="rg7-profile-banner-copy"><span>ACCOUNT PROFILE</span><h2>{displayName}</h2><p>{user?.email}</p></div>
        <span className="rg7-account-type"><ShieldCheck size={14}/>{role}</span>
      </section>

      {error && <div className="rg7-alert is-error" role="alert"><AlertCircle size={17}/><span>{error}</span><button type="button" onClick={()=>setError("")} aria-label="Dismiss error"><X size={16}/></button></div>}
      {message && <div className="rg7-alert is-success" role="status"><CheckCircle2 size={17}/><span>{message}</span><button type="button" onClick={()=>setMessage("")} aria-label="Dismiss message"><X size={16}/></button></div>}

      <form className="rg7-panel rg7-profile-form" onSubmit={submit}>
        <section className="rg7-profile-section">
          <div className="rg7-profile-section-heading"><span className="rg7-profile-section-icon"><UserRound size={18}/></span><div><h2>Personal information</h2><p>Update the name associated with your account.</p></div></div>
          <div className="rg7-profile-fields">
            <label className="rg7-field"><span>Full name</span><div className="rg7-input-wrap"><UserRound size={16}/><input type="text" required minLength={2} maxLength={150} value={form.fullName} onChange={(e)=>update("fullName",e.target.value)} placeholder="Your full name" autoComplete="name"/></div></label>
            <label className="rg7-field"><span>Email address</span><div className="rg7-input-wrap is-disabled"><Mail size={16}/><input type="email" value={user?.email || ""} disabled/><LockKeyhole size={14}/></div><small>Email address cannot currently be changed.</small></label>
            <label className="rg7-field"><span>Account type</span><div className="rg7-input-wrap is-disabled"><ShieldCheck size={16}/><input value={role} disabled/></div></label>
          </div>
        </section>

        <div className="rg7-section-divider"/>
        <section className="rg7-profile-section">
          <div className="rg7-profile-section-heading"><span className="rg7-profile-section-icon is-security"><KeyRound size={18}/></span><div><h2>Change password</h2><p>Use a strong password you do not use on other websites.</p></div></div>
          <div className="rg7-password-fields">
            <label className="rg7-field"><span>Current password</span><div className="rg7-input-wrap"><LockKeyhole size={16}/><input type={showCurrent?"text":"password"} autoComplete="current-password" value={form.currentPassword} onChange={(e)=>update("currentPassword",e.target.value)} placeholder="Enter current password"/><button type="button" onClick={()=>setShowCurrent(v=>!v)} aria-label={showCurrent?"Hide current password":"Show current password"}>{showCurrent?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></label>
            <label className="rg7-field"><span>New password</span><div className="rg7-input-wrap"><KeyRound size={16}/><input type={showNew?"text":"password"} minLength={10} maxLength={128} autoComplete="new-password" value={form.newPassword} onChange={(e)=>update("newPassword",e.target.value)} placeholder="Create a new password"/><button type="button" onClick={()=>setShowNew(v=>!v)} aria-label={showNew?"Hide new password":"Show new password"}>{showNew?<EyeOff size={16}/>:<Eye size={16}/>}</button></div><small>At least 10 characters, including a letter and a number.</small></label>
            <label className="rg7-field"><span>Confirm new password</span><div className="rg7-input-wrap"><KeyRound size={16}/><input type={showConfirm?"text":"password"} autoComplete="new-password" value={form.confirmPassword} onChange={(e)=>update("confirmPassword",e.target.value)} placeholder="Re-enter new password"/><button type="button" onClick={()=>setShowConfirm(v=>!v)} aria-label={showConfirm?"Hide confirmation":"Show confirmation"}>{showConfirm?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></label>
          </div>
        </section>

        <div className="rg7-profile-actions"><span><LockKeyhole size={14}/> Your password is never displayed or stored in this page.</span><button type="submit" className="rg7-button rg7-button-primary" disabled={saving}>{saving ? <span className="rg7-spin">◌</span> : <Save size={15}/>} {saving?"Saving changes…":"Save changes"}</button></div>
      </form>
    </main>
  );
}
