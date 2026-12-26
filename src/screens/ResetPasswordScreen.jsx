import { useState } from "react";
import { PRIMARY, STATUS_COLOR } from "../lib/constants.js";
import { supabase } from "../lib/supabase.js";

export default function ResetPasswordScreen({ onDone }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setError("");
    if (password.length < 6) return setError("Password must be at least 6 characters.");
    if (password !== confirm) return setError("Passwords don't match.");

    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (updateError) return setError(updateError.message);
    onDone();
  }

  return (
    <div>
      <div className="mb-6">
        <div className="text-[20px] font-bold" style={{ color: PRIMARY }}>Set a new password</div>
        <div className="text-[13.5px] text-stone-500 mt-1">Choose a password you haven't used before.</div>
      </div>

      <label className="block text-[12px] font-semibold text-stone-600 mb-1.5">New password</label>
      <input
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="••••••••"
        type="password"
        autoComplete="new-password"
        className="w-full mb-3.5 px-3.5 py-2.5 rounded-[10px] text-[14px]"
        style={{ border: "1px solid #E0E8D3", background: "#F5F8F0" }}
      />
      <label className="block text-[12px] font-semibold text-stone-600 mb-1.5">Confirm new password</label>
      <input
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        placeholder="••••••••"
        type="password"
        autoComplete="new-password"
        className="w-full mb-3 px-3.5 py-2.5 rounded-[10px] text-[14px]"
        style={{ border: "1px solid #E0E8D3", background: "#F5F8F0" }}
      />

      {error && <div className="text-[12.5px] mb-3" style={{ color: STATUS_COLOR.red }}>{error}</div>}

      <button
        onClick={handleSubmit}
        disabled={loading}
        className="w-full py-3 rounded-[10px] text-[14px] font-bold"
        style={{ background: PRIMARY, color: "white", opacity: loading ? 0.6 : 1 }}
      >
        {loading ? "Saving..." : "Save new password"}
      </button>
    </div>
  );
}
