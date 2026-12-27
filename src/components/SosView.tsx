import React, { useState } from 'react';
import {
  Copy,
  Check,
  ExternalLink,
  Pencil,
  PhoneCall,
  Plus,
  ShieldAlert,
  Siren,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { sanitizeDialHref } from '../lib/format';
import type { AlertRecord, FamilyContact, UserProfile } from '../types';

interface SosViewProps {
  user: UserProfile;
  contacts: FamilyContact[];
  onContactsChange: (contacts: FamilyContact[]) => void;
  onUserChange: (user: UserProfile) => void;
  onSosTriggered: (alert: AlertRecord, dialNumber: string) => void;
}

const GUARDIAN_BANNER_URL = '/src/assets/images/scamshield_guardian_card_1798352189815.jpg';

export function SosView({
  user,
  contacts,
  onContactsChange,
  onUserChange,
  onSosTriggered,
}: SosViewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [sosNote, setSosNote] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [triggeringType, setTriggeringType] = useState<string | null>(null);

  // Family contact modal state
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<FamilyContact | null>(null);
  const [cName, setCName] = useState('');
  const [cRel, setCRel] = useState('Spouse / Partner');
  const [cPhone, setCPhone] = useState('');
  const [savingContact, setSavingContact] = useState(false);

  // Dispatch numbers inline edit
  const [editingDispatch, setEditingDispatch] = useState(false);
  const [cyberNo, setCyberNo] = useState(user.cyberCrimeNumber || '1930');
  const [policeStation, setPoliceStation] = useState(user.localPoliceStation || '');
  const [policeNo, setPoliceNo] = useState(user.localPoliceNumber || '112');
  const [savingDispatch, setSavingDispatch] = useState(false);

  async function copyNumber(id: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setErrorMessage('Could not copy automatically. Please dial the displayed number directly.');
    }
  }

  async function triggerSos(type: 'FAMILY' | 'CYBERCRIME' | 'POLICE', contactId?: string) {
    setErrorMessage('');
    setStatusMessage('');
    setTriggeringType(contactId || type);
    try {
      const data = await apiRequest<{ alert: AlertRecord; dialNumber: string }>('/api/sos/trigger', {
        method: 'POST',
        body: JSON.stringify({ type, note: sosNote.trim(), contactId }),
      });
      onSosTriggered(data.alert, data.dialNumber);
      setStatusMessage(`${data.alert.title} — saved to your instant alerts log.`);
      setSosNote('');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to trigger emergency log.');
    } finally {
      setTriggeringType(null);
    }
  }

  function openAddContact() {
    setEditing(null);
    setCName('');
    setCRel('Spouse / Partner');
    setCPhone('');
    setErrorMessage('');
    setShowForm(true);
  }

  function openEditContact(contact: FamilyContact) {
    setEditing(contact);
    setCName(contact.name);
    setCRel(contact.relationship);
    setCPhone(contact.phone);
    setErrorMessage('');
    setShowForm(true);
  }

  async function handleSaveContact(e: React.FormEvent) {
    e.preventDefault();
    setSavingContact(true);
    setErrorMessage('');
    try {
      if (editing) {
        const data = await apiRequest<{ contact: FamilyContact }>(`/api/family/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify({ name: cName.trim(), relationship: cRel.trim(), phone: cPhone.trim() }),
        });
        onContactsChange(contacts.map((c) => (c.id === editing.id ? data.contact : c)));
      } else {
        const data = await apiRequest<{ contact: FamilyContact }>('/api/family', {
          method: 'POST',
          body: JSON.stringify({ name: cName.trim(), relationship: cRel.trim(), phone: cPhone.trim() }),
        });
        onContactsChange([...contacts, data.contact]);
      }
      setShowForm(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save family contact.');
    } finally {
      setSavingContact(false);
    }
  }

  async function handleDeleteContact(id: string) {
    try {
      await apiRequest(`/api/family/${id}`, { method: 'DELETE' });
      onContactsChange(contacts.filter((c) => c.id !== id));
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to remove contact.');
    }
  }

  async function handleSaveDispatch(e: React.FormEvent) {
    e.preventDefault();
    setSavingDispatch(true);
    setErrorMessage('');
    try {
      const data = await apiRequest<{ user: UserProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: user.name,
          phone: user.phone,
          cyberCrimeNumber: cyberNo.trim() || '1930',
          localPoliceStation: policeStation.trim(),
          localPoliceNumber: policeNo.trim() || '112',
          notificationsEnabled: user.notificationsEnabled,
        }),
      });
      onUserChange(data.user);
      setEditingDispatch(false);
      setStatusMessage('Updated encrypted emergency dispatch numbers.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update dispatch numbers.');
    } finally {
      setSavingDispatch(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Calm hero header */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 text-white">
        {!imgFailed ? (
          <img
            src={GUARDIAN_BANNER_URL}
            alt="Calm family smartphone resting on a stone table"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-45"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/75 to-slate-950/40" />
        <div className="relative z-10 p-6 sm:p-8 max-w-2xl">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
            Emergency SOS & Family Guard
          </h1>
          <p className="mt-2 text-sm text-slate-200 leading-relaxed">
            If someone claims you are under digital arrest, disconnect immediately and reach one of your three verified response channels below.
          </p>
        </div>
      </section>

      {/* Optional situational note attached to SOS alerts */}
      <section className="widget-card p-4 sm:p-5">
        <label htmlFor="sos-note" className="block text-xs font-medium text-slate-600 mb-1.5">
          Optional incident note <span className="font-normal text-slate-400">(encrypted & logged when you press Alert)</span>
        </label>
        <input
          id="sos-note"
          type="text"
          maxLength={280}
          value={sosNote}
          onChange={(e) => setSosNote(e.target.value)}
          placeholder="e.g., Caller from +91-80... claims parcel seized and asked for video call"
          className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B3D91] focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/15"
        />
        {statusMessage && (
          <p className="mt-2.5 text-xs font-medium text-[#047857]">{statusMessage}</p>
        )}
        {errorMessage && (
          <p className="mt-2.5 text-xs font-medium text-[#B91C1C]" role="alert">
            {errorMessage}
          </p>
        )}
      </section>

      {/* 3 Primary Emergency Channels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:items-stretch">
        {/* 1. Family Guard Contacts */}
        <section className="lg:col-span-1 widget-card p-5 flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">Option 1 · Trusted Circle</p>
              <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                Family Contacts
              </h2>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF1FA] text-[#0B3D91]">
              <Users className="h-5 w-5" />
            </div>
          </div>

          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            Store up to 5 encrypted family numbers to break isolation immediately during suspicious calls.
          </p>

          <div className="mt-4 flex-1 space-y-2.5">
            {contacts.length === 0 ? (
              <div className="rounded-xl bg-[#F6F8FA] p-4 text-center text-xs text-slate-500">
                No family contacts added yet. Add a spouse, parent, sibling, or close friend.
              </div>
            ) : (
              contacts.map((contact) => (
                <div
                  key={contact.id}
                  className="rounded-xl border border-slate-200 p-3 flex flex-col gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-slate-900 truncate">
                        {contact.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {contact.relationship} · <span className="font-mono tabular-nums">{contact.phone}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit ${contact.name}`}
                        onClick={() => openEditContact(contact)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${contact.name}`}
                        onClick={() => handleDeleteContact(contact.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={triggeringType === contact.id}
                      onClick={() => triggerSos('FAMILY', contact.id)}
                      className="min-h-[38px] flex-1 rounded-lg bg-[#0B3D91] px-2.5 text-xs font-semibold text-white hover:bg-[#082F70] disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                      {triggeringType === contact.id ? 'Alerting...' : 'Call & Alert'}
                    </button>
                    <a
                      href={sanitizeDialHref(contact.phone)}
                      className="min-h-[38px] flex-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center justify-center"
                    >
                      Phone Dial
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>

          {contacts.length < 5 && (
            <button
              type="button"
              onClick={openAddContact}
              className="mt-4 w-full min-h-[44px] rounded-xl border border-[#0B3D91]/30 bg-[#EBF1FA] px-4 text-xs font-semibold text-[#0B3D91] hover:bg-[#dce6f7] inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              Add Family Contact
            </button>
          )}
        </section>

        {/* 2. Cyber Crime Helpline */}
        <section className="lg:col-span-1 widget-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">Option 2 · Financial Fraud Desk</p>
                <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                  Cyber Crime Helpline
                </h2>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#B45309]">
                <ShieldAlert className="h-5 w-5" />
              </div>
            </div>

            <div className="mt-5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-4">
              <p className="text-xs font-medium text-[#92400E]">24/7 Rapid Reporting Number</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="font-mono text-3xl font-bold tabular-nums text-[#78350F]">
                  {user.cyberCrimeNumber || '1930'}
                </span>
                <button
                  type="button"
                  onClick={() => copyNumber('cyber', user.cyberCrimeNumber || '1930')}
                  className="min-h-[38px] rounded-lg bg-white px-3 text-xs font-medium text-[#92400E] border border-[#FDE68A] hover:bg-[#FEF3C7] inline-flex items-center gap-1.5"
                >
                  {copiedId === 'cyber' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedId === 'cyber' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <p className="mt-4 text-xs text-slate-600 leading-relaxed">
              Call immediately if any bank transfer, UPI payment, or OTP was shared. Fast reporting helps freeze recipient mule accounts during the golden hour.
            </p>

            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#0B3D91] hover:underline"
            >
              National Cyber Crime Portal (cybercrime.gov.in)
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="mt-6 space-y-2">
            <button
              type="button"
              disabled={triggeringType === 'CYBERCRIME'}
              onClick={() => triggerSos('CYBERCRIME')}
              className="w-full min-h-[46px] rounded-xl bg-[#B45309] px-4 text-sm font-semibold text-white hover:bg-[#92400E] disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <PhoneCall className="h-4 w-4" />
              {triggeringType === 'CYBERCRIME' ? 'Logging Incident...' : `Dispatch & Dial ${user.cyberCrimeNumber || '1930'}`}
            </button>
            <a
              href={sanitizeDialHref(user.cyberCrimeNumber || '1930')}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center justify-center"
            >
              Direct Mobile Dial ({user.cyberCrimeNumber || '1930'})
            </a>
          </div>
        </section>

        {/* 3. Local Police Dispatch */}
        <section className="lg:col-span-1 widget-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">Option 3 · Immediate Safety</p>
                <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                  Local Police Dispatch
                </h2>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#B91C1C]">
                <Siren className="h-5 w-5" />
              </div>
            </div>

            <div className="mt-5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-4">
              <p className="text-xs font-medium text-[#991B1B] truncate">
                {user.localPoliceStation || 'Unified Emergency Dispatch'}
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="font-mono text-3xl font-bold tabular-nums text-[#7F1D1D]">
                  {user.localPoliceNumber || '112'}
                </span>
                <button
                  type="button"
                  onClick={() => copyNumber('police', user.localPoliceNumber || '112')}
                  className="min-h-[38px] rounded-lg bg-white px-3 text-xs font-medium text-[#991B1B] border border-[#FECACA] hover:bg-[#FEE2E2] inline-flex items-center gap-1.5"
                >
                  {copiedId === 'police' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedId === 'police' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <p className="mt-4 text-xs text-slate-600 leading-relaxed">
              Use unified emergency (112) or configure your nearest local police station direct desk number so you can verify any claimed warrant independently.
            </p>

            {!editingDispatch ? (
              <button
                type="button"
                onClick={() => {
                  setCyberNo(user.cyberCrimeNumber || '1930');
                  setPoliceStation(user.localPoliceStation || '');
                  setPoliceNo(user.localPoliceNumber || '112');
                  setEditingDispatch(true);
                }}
                className="mt-3 text-xs font-medium text-[#0B3D91] hover:underline inline-flex items-center gap-1"
              >
                <Pencil className="h-3.5 w-3.5" />
                Customize local dispatch numbers
              </button>
            ) : (
              <form onSubmit={handleSaveDispatch} className="mt-3 space-y-2.5 rounded-xl bg-[#F6F8FA] p-3">
                <input
                  type="text"
                  value={policeStation}
                  onChange={(e) => setPoliceStation(e.target.value)}
                  placeholder="Nearest police station name"
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    value={policeNo}
                    onChange={(e) => setPoliceNo(e.target.value)}
                    placeholder="Police no (112)"
                    className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs"
                  />
                  <input
                    type="tel"
                    value={cyberNo}
                    onChange={(e) => setCyberNo(e.target.value)}
                    placeholder="Cyber no (1930)"
                    className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={savingDispatch}
                    className="min-h-[36px] flex-1 rounded-lg bg-[#0B3D91] px-3 text-xs font-semibold text-white hover:bg-[#082F70]"
                  >
                    {savingDispatch ? 'Saving...' : 'Save Numbers'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingDispatch(false)}
                    className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-600"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="mt-6 space-y-2">
            <button
              type="button"
              disabled={triggeringType === 'POLICE'}
              onClick={() => triggerSos('POLICE')}
              className="w-full min-h-[46px] rounded-xl bg-[#B91C1C] px-4 text-sm font-semibold text-white hover:bg-[#991B1B] disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <PhoneCall className="h-4 w-4" />
              {triggeringType === 'POLICE' ? 'Logging Dispatch...' : `Dispatch Police (${user.localPoliceNumber || '112'})`}
            </button>
            <a
              href={sanitizeDialHref(user.localPoliceNumber || '112')}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center justify-center"
            >
              Direct Mobile Dial ({user.localPoliceNumber || '112'})
            </a>
          </div>
        </section>
      </div>

      {/* Add / Edit Family Contact Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/45 backdrop-blur-xs"
            onClick={() => setShowForm(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editing ? 'Edit Family Contact' : 'Add Family Contact'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowForm(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveContact} className="space-y-4">
              <div>
                <label htmlFor="fc-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Full Name
                </label>
                <input
                  id="fc-name"
                  type="text"
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder="Rohan Rao"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#0B3D91] focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/15"
                />
              </div>

              <div>
                <label htmlFor="fc-rel" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Relationship
                </label>
                <select
                  id="fc-rel"
                  value={cRel}
                  onChange={(e) => setCRel(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm focus:border-[#0B3D91] focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/15"
                >
                  <option>Spouse / Partner</option>
                  <option>Parent</option>
                  <option>Sibling</option>
                  <option>Adult Child</option>
                  <option>Trusted Friend</option>
                </select>
              </div>

              <div>
                <label htmlFor="fc-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Phone Number <span className="font-normal text-slate-400">(stored encrypted)</span>
                </label>
                <input
                  id="fc-phone"
                  type="tel"
                  required
                  value={cPhone}
                  onChange={(e) => setCPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 font-mono text-sm focus:border-[#0B3D91] focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/15"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="min-h-[42px] rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingContact}
                  className="min-h-[42px] rounded-xl bg-[#0B3D91] px-5 text-sm font-semibold text-white hover:bg-[#082F70]"
                >
                  {savingContact ? 'Encrypting...' : editing ? 'Save Changes' : 'Save Contact'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
