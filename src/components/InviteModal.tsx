import React, { useState, useEffect } from 'react';
import {
  X, Send, Mail, Copy, Check, Shield, Users, CheckCircle2, Trash2, AlertTriangle,
} from 'lucide-react';
import { UserRole, User } from '../types';
import { getSafeAvatarUrl, DEFAULT_AVATAR_SVG } from './UserAvatar';

interface InviteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendInvite: (email: string, name: string, role: UserRole) => void;
  onRemoveMember?: (userId: string) => void;
  hostName: string;
  flatName?: string;
  existingMembers?: User[]; // all current flat members
}

export const InviteModal: React.FC<InviteModalProps> = ({
  isOpen,
  onClose,
  onSendInvite,
  onRemoveMember,
  hostName,
  flatName = 'Flat',
  existingMembers = [],
}) => {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('member');
  const [copied, setCopied] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [duplicateUser, setDuplicateUser] = useState<User | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setEmail('');
      setName('');
      setRole('member');
      setSentSuccess(false);
      setDuplicateUser(null);
      setConfirmDelete(false);
    }
  }, [isOpen]);

  // Check for duplicate as user types
  useEffect(() => {
    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      setDuplicateUser(null);
      return;
    }
    const found = existingMembers.find(
      (u) => (u.email || '').toLowerCase().trim() === normalized
    );
    setDuplicateUser(found || null);
    setConfirmDelete(false);
  }, [email, existingMembers]);

  if (!isOpen) return null;

  const inviteLink = `${window.location.origin}/?invite=${encodeURIComponent(flatName)}-${encodeURIComponent(email || 'new')}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !name.trim()) return;
    if (duplicateUser) return; // block if duplicate

    onSendInvite(email.trim(), name.trim(), role);
    setSentSuccess(true);
    setTimeout(() => {
      setSentSuccess(false);
      setEmail('');
      setName('');
      onClose();
    }, 1800);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDeleteDuplicate = () => {
    if (!duplicateUser || !onRemoveMember) return;
    onRemoveMember(duplicateUser.id);
    setDuplicateUser(null);
    setConfirmDelete(false);
    // keep email/name so host can immediately re-invite after delete
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div
        className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
              <Send className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[17px] font-bold text-slate-900">Invite Roommate</h3>
              <p className="text-[12px] text-slate-500">Send an invitation to {flatName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success state */}
        {sentSuccess ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto animate-bounce">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h4 className="text-[18px] font-bold text-slate-900">Invitation Sent!</h4>
            <p className="text-[13px] text-slate-600">
              <strong>{name}</strong> can now log in with <strong>{email}</strong> and their name will show as <strong>{name}</strong>.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
            {/* Host notice */}
            <div className="p-3 rounded-2xl bg-slate-100 border border-slate-200 text-[12px] text-slate-800">
              👑 Inviting as Host <strong>{hostName}</strong>. The name you enter here is what the person will see when they log in.
            </div>

            {/* Name field */}
            <div>
              <label className="block text-[11px] font-mono uppercase text-slate-500 font-semibold mb-1">
                Roommate's Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Vijay Kumar"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:border-slate-800 focus:bg-white rounded-xl px-3 py-2 text-slate-900 text-[13px] outline-none transition-all"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                This exact name will appear on their profile when they log in.
              </p>
            </div>

            {/* Email field */}
            <div>
              <label className="block text-[11px] font-mono uppercase text-slate-500 font-semibold mb-1">
                Roommate's Email Address *
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  required
                  placeholder="email@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`w-full bg-slate-50 border focus:bg-white rounded-xl pl-10 pr-3 py-2 text-slate-900 font-mono text-[13px] outline-none transition-all ${
                    duplicateUser
                      ? 'border-amber-400 focus:border-amber-500'
                      : 'border-slate-200 focus:border-slate-800'
                  }`}
                />
              </div>
            </div>

            {/* ── Duplicate member warning ── */}
            {duplicateUser && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-amber-900">
                      This email already belongs to a member
                    </p>
                    <p className="text-[12px] text-amber-700 mt-0.5">
                      <strong>{duplicateUser.name}</strong> ({duplicateUser.email}) is already in {flatName}.
                    </p>
                  </div>
                </div>

                {/* Member card */}
                <div className="flex items-center gap-3 p-2.5 bg-white rounded-xl border border-amber-200">
                  <div className="w-9 h-9 rounded-full overflow-hidden border border-slate-200 shrink-0">
                    <img
                      src={getSafeAvatarUrl(duplicateUser.avatar)}
                      alt={duplicateUser.name}
                      className="w-full h-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).src = DEFAULT_AVATAR_SVG; }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-slate-900 truncate">{duplicateUser.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{duplicateUser.email}</p>
                    <p className="text-[10px] text-slate-400 capitalize">{duplicateUser.role}</p>
                  </div>
                </div>

                {!confirmDelete ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove & Re-invite with new name
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-[12px] font-semibold text-rose-700 text-center">
                      This will delete <strong>{duplicateUser.name}</strong> and all their history. Are you sure?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="flex-1 py-2 rounded-xl border border-slate-200 text-slate-700 text-[12px] font-semibold cursor-pointer hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleDeleteDuplicate}
                        className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[12px] font-bold cursor-pointer flex items-center justify-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Yes, Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Role picker — only show when no duplicate */}
            {!duplicateUser && (
              <div>
                <label className="block text-[11px] font-mono uppercase text-slate-500 font-semibold mb-1">
                  Assign Role
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('member')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      role === 'member'
                        ? 'border-slate-900 bg-slate-900 text-white shadow-xs font-semibold'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold text-[13px]">
                      <Users className={`w-4 h-4 ${role === 'member' ? 'text-white' : 'text-slate-600'}`} /> Member
                    </div>
                    <p className={`text-[11px] mt-0.5 ${role === 'member' ? 'text-slate-300' : 'text-slate-500'}`}>
                      Logs expenses with host approval
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole('co-host')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      role === 'co-host'
                        ? 'border-slate-900 bg-slate-900 text-white shadow-xs font-semibold'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold text-[13px]">
                      <Shield className={`w-4 h-4 ${role === 'co-host' ? 'text-white' : 'text-slate-700'}`} /> Co-Host
                    </div>
                    <p className={`text-[11px] mt-0.5 ${role === 'co-host' ? 'text-slate-300' : 'text-slate-500'}`}>
                      Can invite others & manage bills
                    </p>
                  </button>
                </div>
              </div>
            )}

            {/* Share link — only show when no duplicate */}
            {!duplicateUser && (
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <label className="block text-[11px] font-mono uppercase text-slate-500 font-semibold">
                  Or Share Direct Link
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={inviteLink}
                    className="flex-1 bg-slate-100 border border-slate-200 rounded-xl px-3 py-1.5 text-[11px] font-mono text-slate-600 outline-none truncate"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-semibold text-[12px] flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Action buttons */}
            <div className="flex gap-2 pt-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-[13px] font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              {!duplicateUser && (
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 text-white font-semibold text-[13px] hover:bg-slate-800 shadow-sm flex items-center justify-center gap-2 border border-slate-800 cursor-pointer"
                >
                  <Send className="w-4 h-4" /> Send Invite
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
