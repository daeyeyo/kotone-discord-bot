"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, X } from "lucide-react";
import {
  ERAS,
  ERA_ORDER,
  RARITY_ORDER,
  S_MEMBERS,
  S_ORDER,
} from "@/lib/catalog";
import type { PlayerProfile } from "@/lib/db/players";

export function ProfileSettingsModal({ profile }: { profile: PlayerProfile }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [biases, setBiases] = useState<string[]>(profile.biases);
  const [targetMember, setTargetMember] = useState(
    profile.target?.memberCode ?? ""
  );
  const [targetEra, setTargetEra] = useState(profile.target?.era ?? "");
  const [targetRarity, setTargetRarity] = useState(
    profile.target?.rarity ?? ""
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openModal = () => {
    setBio(profile.bio ?? "");
    setBiases(profile.biases);
    setTargetMember(profile.target?.memberCode ?? "");
    setTargetEra(profile.target?.era ?? "");
    setTargetRarity(profile.target?.rarity ?? "");
    setError(null);
    setOpen(true);
  };

  const toggleBias = (code: string) => {
    setBiases((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const availableErasForMember = targetMember
    ? ERA_ORDER.filter((eraKey) => targetMember in ERAS[eraKey].members)
    : ERA_ORDER;

  const handleMemberChange = (nextMember: string) => {
    setTargetMember(nextMember);
    if (!nextMember) {
      setTargetEra("");
      setTargetRarity("");
      return;
    }
    if (targetEra && !(nextMember in (ERAS[targetEra]?.members ?? {}))) {
      setTargetEra("");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const res = await fetch("/api/actions/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bio: bio.trim() || null,
          biases,
          target: targetMember
            ? {
                memberCode: targetMember,
                era: targetEra || null,
                rarity: targetRarity || null,
              }
            : null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to update profile.");
      } else {
        setOpen(false);
        router.refresh();
      }
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-[#ff6b8b]/50 hover:bg-white/10 hover:text-white"
      >
        <Pencil className="h-3.5 w-3.5 text-[#ff9bb0]" />
        Edit Profile
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setOpen(false)}
        >
          <form
            onSubmit={handleSave}
            className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-3xl border border-white/15 bg-[#0e0e18] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-extrabold text-white">
                  Edit Profile Settings
                </h2>
                <p className="text-xs text-zinc-400">
                  Changes sync immediately with Discord commands (/bio, /bias,
                  /target).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Bio */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label className="font-semibold text-zinc-200">
                  Profile Bio
                </label>
                <span className="font-mono text-zinc-400">
                  {bio.trim().length}/300
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={300}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Write a short bio for your collector profile..."
                className="w-full rounded-xl border border-white/10 bg-black/40 p-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#ff6b8b]/60 focus:outline-none"
              />
            </div>

            {/* Biases */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-200">
                  Biases ({biases.length} selected)
                </span>
                {biases.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setBiases([])}
                    className="text-zinc-400 hover:text-[#ff9bb0]"
                  >
                    Clear biases
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {S_ORDER.map((code, idx) => {
                  const selected = biases.includes(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => toggleBias(code)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        selected
                          ? "border-[#ff6b8b] bg-[#ff6b8b]/20 text-white"
                          : "border-white/10 bg-black/30 text-zinc-400 hover:border-white/25 hover:text-white"
                      }`}
                    >
                      S{idx + 1} {S_MEMBERS[code]?.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Drop Target */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-200">
                  Drop Target (3× pull weight within rarity tier)
                </span>
                {targetMember && (
                  <button
                    type="button"
                    onClick={() => handleMemberChange("")}
                    className="text-zinc-400 hover:text-[#ff9bb0]"
                  >
                    Clear target
                  </button>
                )}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <select
                  value={targetMember}
                  onChange={(e) => handleMemberChange(e.target.value)}
                  className="h-10 rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-white focus:border-[#ff6b8b]/60 focus:outline-none"
                >
                  <option value="">No target</option>
                  {S_ORDER.map((code, idx) => (
                    <option key={code} value={code}>
                      S{idx + 1} • {S_MEMBERS[code]?.name}
                    </option>
                  ))}
                </select>

                <select
                  value={targetEra}
                  disabled={!targetMember}
                  onChange={(e) => setTargetEra(e.target.value)}
                  className="h-10 rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-white focus:border-[#ff6b8b]/60 focus:outline-none disabled:opacity-40"
                >
                  <option value="">Any Era</option>
                  {availableErasForMember.map((eraKey) => (
                    <option key={eraKey} value={eraKey}>
                      {ERAS[eraKey].name}
                    </option>
                  ))}
                </select>

                <select
                  value={targetRarity}
                  disabled={!targetMember}
                  onChange={(e) => setTargetRarity(e.target.value)}
                  className="h-10 rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-white focus:border-[#ff6b8b]/60 focus:outline-none disabled:opacity-40"
                >
                  <option value="">Any Rarity</option>
                  {RARITY_ORDER.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {error && (
              <p className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2.5 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#ff6b8b] px-4 py-2 text-xs font-bold text-white hover:bg-[#ff547a] disabled:opacity-50"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
