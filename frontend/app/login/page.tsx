"use client";
import { useState, FormEvent, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { login, register } from "@/lib/api";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [institution, setInstitution] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      let token: string;
      if (mode === "login") {
        const res = await login(email, password);
        token = res.access_token;
      } else {
        const res = await register({ email, password, full_name: fullName, institution });
        token = res.access_token;
      }
      localStorage.setItem("token", token);
      // Set cookie so middleware can read it
      document.cookie = `token=${token}; path=/; max-age=86400`;
      const from = params.get("from") || "/dashboard";
      router.push(from);
    } catch (err: any) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f7f7] flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-10 h-10 bg-[#0f0f0f] rounded-[10px] mb-3">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="white" strokeWidth="1.5">
              <path d="M9 2L2 7v9h5v-5h4v5h5V7L9 2z" />
            </svg>
          </div>
          <h1 className="text-[16px] font-semibold text-[#0f0f0f]">Climate Risk Platform</h1>
          <p className="text-[11px] text-[#999] mt-0.5">Zimbabwe Research — HIT</p>
        </div>

        <div className="bg-white rounded-[14px] p-6 shadow-[0_1px_3px_rgba(0,0,0,.06)]">
          {/* Tabs */}
          <div className="flex gap-1 mb-5 bg-[#f5f5f5] p-1 rounded-[8px]">
            {(["login", "register"] as const).map((m) => (
              <button
                key={m}
                onClick={() => { setMode(m); setError(""); }}
                className={`flex-1 py-1.5 text-[11px] font-medium rounded-[6px] transition-colors capitalize ${
                  mode === m ? "bg-white text-[#0f0f0f] shadow-sm" : "text-[#999]"
                }`}
              >
                {m === "login" ? "Sign In" : "Register"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === "register" && (
              <>
                <div>
                  <label className="text-[10px] font-medium text-[#888] uppercase tracking-wider block mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full border border-[#e8e8e8] rounded-[8px] px-3 py-2 text-[13px] text-[#0f0f0f] outline-none focus:border-[#0f0f0f] transition-colors"
                    placeholder="Your name"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-medium text-[#888] uppercase tracking-wider block mb-1">
                    Institution
                  </label>
                  <input
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    className="w-full border border-[#e8e8e8] rounded-[8px] px-3 py-2 text-[13px] text-[#0f0f0f] outline-none focus:border-[#0f0f0f] transition-colors"
                    placeholder="e.g. HIT Zimbabwe"
                  />
                </div>
              </>
            )}

            <div>
              <label className="text-[10px] font-medium text-[#888] uppercase tracking-wider block mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-[#e8e8e8] rounded-[8px] px-3 py-2 text-[13px] text-[#0f0f0f] outline-none focus:border-[#0f0f0f] transition-colors"
                placeholder="researcher@hit.ac.zw"
              />
            </div>

            <div>
              <label className="text-[10px] font-medium text-[#888] uppercase tracking-wider block mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-[#e8e8e8] rounded-[8px] px-3 py-2 text-[13px] text-[#0f0f0f] outline-none focus:border-[#0f0f0f] transition-colors"
                placeholder="••••••••"
              />
            </div>

            {error && (
              <p className="text-[11px] text-[#c0392b] bg-[#fdf0f0] px-3 py-2 rounded-[6px]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#0f0f0f] text-white text-[12px] font-medium py-2.5 rounded-[8px] hover:bg-[#333] transition-colors disabled:opacity-50 mt-1"
            >
              {loading ? "Loading…" : mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>
        </div>

        <p className="text-center text-[10px] text-[#ccc] mt-4">
          Climate Risk & Crop Insurance Research Platform
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
