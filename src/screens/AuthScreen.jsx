import { useState } from "react";
import { PRIMARY, STATUS_COLOR } from "../lib/constants.js";
import { supabase } from "../lib/supabase.js";
import { checkSignupAvailability } from "../lib/db.js";
import { COUNTRY_CODES, isValidPhoneNumber, joinPhone } from "../lib/country-codes.js";
import { passwordIsStrong, passwordRuleResults } from "../lib/password-rules.js";

const fieldStyle = { border: "1px solid #E0E8D3", background: "#F5F8F0" };
const invalidFieldStyle = { ...fieldStyle, border: `1px solid ${STATUS_COLOR.red}` };

function initialMode() {
  const requested = new URLSearchParams(window.location.search).get("mode");
  return requested === "signup" ? "signup" : "signin";
}

// Supabase answers a wrong password and an unknown email with the very same
// "Invalid login credentials" error (on purpose, so a sign-in form can't be
// used to find out who has an account).
function isInvalidCredentials(authError) {
  return authError?.code === "invalid_credentials" || /invalid login credentials/i.test(authError?.message || "");
}

export default function AuthScreen() {
  const [mode, setMode] = useState(initialMode); // 'signin' | 'signup' | 'forgot'
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [countryIso2, setCountryIso2] = useState("US");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [invalidFields, setInvalidFields] = useState(() => new Set());
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  // Pairs every error message with which field(s) it's about, so the message
  // can be announced to screen readers and the offending inputs marked
  // invalid, instead of leaving a sighted user to match generic text back to
  // one of several identical-looking fields on their own.
  function failWith(message, fields = []) {
    setInvalidFields(new Set(fields));
    setError(message);
  }

  function fieldProps(key) {
    return {
      "aria-invalid": invalidFields.has(key) || undefined,
      style: invalidFields.has(key) ? invalidFieldStyle : fieldStyle,
    };
  }

  function switchMode(next) {
    setMode(next);
    setError("");
    setInvalidFields(new Set());
    setNotice("");
  }

  // Whether an account exists for this email, or null when that can't be
  // checked right now (the caller then just carries on as it did before).
  async function accountExists(emailValue) {
    try {
      const { emailTaken } = await checkSignupAvailability(emailValue, null);
      return !!emailTaken;
    } catch {
      return null;
    }
  }

  function phoneDigits() {
    return phone.trim().replace(/\D/g, "");
  }

  function fullPhoneNumber() {
    return joinPhone(countryIso2, phone);
  }

  async function handleSubmit() {
    setError("");
    setInvalidFields(new Set());
    setNotice("");

    if (mode === "forgot") {
      if (!email.trim()) return failWith("Enter your email.", ["email"]);
      setLoading(true);
      if ((await accountExists(email.trim())) === false) {
        setLoading(false);
        return failWith("We couldn't find an account with that email.", ["email"]);
      }
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/app/`,
      });
      setLoading(false);
      if (resetError) return failWith(resetError.message);
      return setNotice("Check your email for a password reset link.");
    }

    // Collect every locally-knowable problem at once, rather than only the
    // first one, so a mostly-empty form doesn't take several failed submits
    // to fully diagnose.
    const problems = [];
    const badFields = [];
    if (!email.trim()) {
      problems.push("Enter your email.");
      badFields.push("email");
    }
    if (!password) {
      problems.push("Enter your password.");
      badFields.push("password");
    }
    if (mode === "signup") {
      if (!firstName.trim()) {
        problems.push("Enter your first name.");
        badFields.push("firstName");
      }
      if (!lastName.trim()) {
        problems.push("Enter your last name.");
        badFields.push("lastName");
      }
      if (!phone.trim()) {
        problems.push("Enter your phone number.");
        badFields.push("phone");
      } else if (!isValidPhoneNumber(phoneDigits(), countryIso2)) {
        problems.push("Enter a valid phone number.");
        badFields.push("phone");
      }
      if (password && !passwordIsStrong(password)) {
        problems.push("Choose a stronger password — it doesn't meet the requirements below.");
        badFields.push("password");
      }
      if (password && confirmPassword && password !== confirmPassword) {
        problems.push("Passwords don't match.");
        badFields.push("password", "confirmPassword");
      }
    }
    if (problems.length) return failWith(problems.join("\n"), badFields);

    setLoading(true);

    if (mode === "signup") {
      try {
        const { emailTaken, phoneTaken } = await checkSignupAvailability(email.trim(), fullPhoneNumber());
        if (emailTaken) {
          setLoading(false);
          return failWith("This email is already associated with an account.", ["email"]);
        }
        if (phoneTaken) {
          setLoading(false);
          return failWith("This phone number is already associated with an account.", ["phone"]);
        }
      } catch {
        setLoading(false);
        return failWith("Couldn't verify your details. Try again.");
      }
    }

    const { error: authError } =
      mode === "signin"
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              data: { first_name: firstName.trim(), last_name: lastName.trim(), phone: fullPhoneNumber() },
              emailRedirectTo: `${window.location.origin}/app/`,
            },
          });

    if (authError && mode === "signin" && isInvalidCredentials(authError)) {
      const exists = await accountExists(email.trim());
      setLoading(false);
      if (exists === false) return failWith("No account found with this email.", ["email"]);
      return failWith(
        exists ? "Incorrect password. Try again, or tap Forgot password." : "Incorrect email or password.",
        exists ? ["password"] : ["email", "password"]
      );
    }

    setLoading(false);

    if (authError) return failWith(authError.message);
    if (mode === "signup") setNotice("Check your email to confirm your account.");
  }

  const titles = { signin: "Sign in", signup: "Create account", forgot: "Reset password" };
  const subtitles = {
    signin: "Welcome back to your home's record.",
    signup: "Start the record of your home.",
    forgot: "We'll email you a link to set a new one.",
  };
  const submitLabels = { signin: "Sign in", signup: "Sign up", forgot: "Send reset link" };
  const ruleResults = passwordRuleResults(password);

  return (
    <div>
      <div className="mb-6">
        <div className="text-[20px] font-bold" style={{ color: PRIMARY }}>{titles[mode]}</div>
        <div className="text-[13.5px] text-stone-500 mt-1">{subtitles[mode]}</div>
      </div>

      {mode === "signup" && (
        <div className="flex gap-2 mb-2">
          <div className="flex-1">
            <label className="block text-[11px] font-semibold text-stone-500 mb-1">First name</label>
            <input
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="First name"
              autoComplete="given-name"
              className="w-full px-3 py-2.5 rounded-lg text-[13.5px]"
              {...fieldProps("firstName")}
            />
          </div>
          <div className="flex-1">
            <label className="block text-[11px] font-semibold text-stone-500 mb-1">Last name</label>
            <input
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Last name"
              autoComplete="family-name"
              className="w-full px-3 py-2.5 rounded-lg text-[13.5px]"
              {...fieldProps("lastName")}
            />
          </div>
        </div>
      )}

      <label className="block text-[11px] font-semibold text-stone-500 mb-1">Email</label>
      <input
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@email.com"
        type="email"
        autoComplete="email"
        className="w-full mb-3 px-3.5 py-2.5 rounded-lg text-[13.5px]"
        {...fieldProps("email")}
      />

      {mode === "signup" && (
        <div className="mb-3">
          <label className="block text-[11px] font-semibold text-stone-500 mb-1">Phone number</label>
          <div className="flex gap-2">
            <select
              value={countryIso2}
              onChange={(e) => setCountryIso2(e.target.value)}
              aria-label="Country code"
              className="px-2 py-2.5 rounded-lg text-[13.5px]"
              style={fieldStyle}
            >
              {COUNTRY_CODES.map((c) => (
                <option key={c.iso2} value={c.iso2}>
                  {c.flag} {c.dial}
                </option>
              ))}
            </select>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone number"
              type="tel"
              autoComplete="tel-national"
              className="flex-1 px-3 py-2.5 rounded-lg text-[13.5px]"
              {...fieldProps("phone")}
            />
          </div>
        </div>
      )}

      {mode !== "forgot" && (
        <>
          <label className="block text-[11px] font-semibold text-stone-500 mb-1">Password</label>
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            type="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            className={`w-full px-3.5 py-2.5 rounded-lg text-[13.5px] ${mode === "signup" ? "mb-2" : "mb-3"}`}
            {...fieldProps("password")}
          />
        </>
      )}

      {mode === "signup" && (
        <>
          <ul className="mb-3 flex flex-wrap gap-x-3 gap-y-0.5">
            {ruleResults.map((rule) => (
              <li
                key={rule.key}
                className="text-[11px]"
                style={{ color: rule.met ? STATUS_COLOR.green : "#625D56" }}
              >
                {rule.met ? "✓" : "·"} {rule.label}
              </li>
            ))}
          </ul>
          <label className="block text-[11px] font-semibold text-stone-500 mb-1">Confirm password</label>
          <input
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••"
            type="password"
            autoComplete="new-password"
            className="w-full mb-3 px-3.5 py-2.5 rounded-lg text-[13.5px]"
            {...fieldProps("confirmPassword")}
          />
        </>
      )}

      {mode === "signin" && (
        <button
          onClick={() => switchMode("forgot")}
          className="w-full text-right text-[12px] mb-4 -mt-1 cursor-pointer hover:underline"
          style={{ color: PRIMARY }}
        >
          Forgot password?
        </button>
      )}

      {error && (
        <div
          role="alert"
          aria-live="assertive"
          aria-atomic="true"
          className="text-[12.5px] mb-3"
          style={{ color: STATUS_COLOR.red, whiteSpace: "pre-line" }}
        >
          {error}
        </div>
      )}
      {notice && <div className="text-[12.5px] mb-3" style={{ color: STATUS_COLOR.green }}>{notice}</div>}

      <button
        onClick={handleSubmit}
        disabled={loading}
        className="w-full py-3 rounded-lg text-[14px] font-bold mb-4 cursor-pointer hover:opacity-90 transition-opacity disabled:cursor-not-allowed"
        style={{ background: PRIMARY, color: "white", opacity: loading ? 0.6 : 1 }}
      >
        {loading ? "Please wait..." : submitLabels[mode]}
      </button>

      {mode === "forgot" ? (
        <button
          onClick={() => switchMode("signin")}
          className="w-full text-[12.5px] text-stone-500 cursor-pointer hover:text-stone-700 hover:underline"
        >
          Back to sign in
        </button>
      ) : (
        <button
          onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}
          className="w-full text-[12.5px] text-stone-500 cursor-pointer hover:text-stone-700 hover:underline"
        >
          {mode === "signin" ? "Need an account? Sign up" : "Have an account? Sign in"}
        </button>
      )}
    </div>
  );
}
