import { useState } from "react";
import { PRIMARY, STATUS_COLOR } from "../lib/constants.js";
import { supabase } from "../lib/supabase.js";

export default function AuthScreen() {
  const [mode, setMode] = useState("signin"); // 'signin' | 'signup' | 'forgot'
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  function switchMode(next) {
    setMode(next);
    setError("");
    setNotice("");
  }

  async function handleSubmit() {
    setError("");
    setNotice("");
    if (!email.trim()) return setError("Enter your email.");

    if (mode === "forgot") {
      setLoading(true);
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim());
      setLoading(false);
      if (resetError) return setError(resetError.message);
      return setNotice("Check your email for a password reset link.");
    }

    if (!password) return setError("Enter your password.");

    setLoading(true);
    const { error: authError } =
      mode === "signin"
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
    setLoading(false);

    if (authError) return setError(authError.message);
    if (mode === "signup") setNotice("Check your email to confirm your account.");
  }

  const titles = { signin: "Sign in", signup: "Create account", forgot: "Reset password" };
  const subtitles = {
    signin: "Welcome back to your home's record.",
    signup: "Start the record of your home.",
    forgot: "We'll email you a link to set a new one.",
  };
  const submitLabels = { signin: "Sign in", signup: "Sign up", forgot: "Send reset link" };

  return (
    <div>
      <div className="mb-6">
        <div className="text-[20px] font-bold" style={{ color: PRIMARY }}>{titles[mode]}</div>
        <div className="text-[13.5px] text-stone-500 mt-1">{subtitles[mode]}</div>
      </div>

      <label className="block text-[12px] font-semibold text-stone-600 mb-1.5">Email</label>
      <input
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@email.com"
        type="email"
        autoComplete="email"
        className="w-full mb-3.5 px-3.5 py-2.5 rounded-[10px] text-[14px]"
        style={{ border: "1px solid #E0E8D3", background: "#F5F8F0" }}
      />
      {mode !== "forgot" && (
        <>
          <label className="block text-[12px] font-semibold text-stone-600 mb-1.5">Password</label>
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            type="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            className="w-full mb-3 px-3.5 py-2.5 rounded-[10px] text-[14px]"
            style={{ border: "1px solid #E0E8D3", background: "#F5F8F0" }}
          />
        </>
      )}

      {mode === "signin" && (
        <button onClick={() => switchMode("forgot")} className="w-full text-right text-[12px] mb-4 -mt-1" style={{ color: PRIMARY }}>
          Forgot password?
        </button>
      )}

      {error && <div className="text-[12.5px] mb-3" style={{ color: STATUS_COLOR.red }}>{error}</div>}
      {notice && <div className="text-[12.5px] mb-3" style={{ color: STATUS_COLOR.green }}>{notice}</div>}

      <button
        onClick={handleSubmit}
        disabled={loading}
        className="w-full py-3 rounded-[10px] text-[14px] font-bold mb-4"
        style={{ background: PRIMARY, color: "white", opacity: loading ? 0.6 : 1 }}
      >
        {loading ? "Please wait..." : submitLabels[mode]}
      </button>

      {mode === "forgot" ? (
        <button onClick={() => switchMode("signin")} className="w-full text-[12.5px] text-stone-500">
          Back to sign in
        </button>
      ) : (
        <button onClick={() => switchMode(mode === "signin" ? "signup" : "signin")} className="w-full text-[12.5px] text-stone-500">
          {mode === "signin" ? "Need an account? Sign up" : "Have an account? Sign in"}
        </button>
      )}
    </div>
  );
}
