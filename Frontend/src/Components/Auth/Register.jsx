import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  HeartPulse,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import api from "../../api";

function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  const submitRegistration = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (form.password !== form.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    if (form.password.length < 8 || form.password.length > 72) {
      toast.error("Password must be between 8 and 72 characters");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/auth/register", {
        username: form.username,
        email: form.email,
        phone: form.phone,
        password: form.password,
      });
      toast.success("Registration successful! Please login.");
      navigate("/login");
    } catch (error) {
      toast.error(error.response?.data?.message || "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    "h-11 w-full rounded-xl border border-[#DCE9EF] bg-[#F8FBFD] pl-11 pr-4 text-sm font-medium text-[#082B59] placeholder:text-[#94A3B8] outline-none transition-all duration-200 focus:border-[#00A99D] focus:bg-white focus:ring-4 focus:ring-[#00A99D]/10";

  return (
    <div className="font-portal min-h-screen w-full bg-[#F5FAFC] text-[#26384A] flex relative selection:bg-[#00A99D] selection:text-white">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 right-[-6%] h-[460px] w-[460px] rounded-full bg-[#00A99D]/10 blur-[110px]" />
        <div className="absolute -bottom-32 left-[15%] h-[420px] w-[420px] rounded-full bg-[#087EBD]/8 blur-[90px]" />
      </div>

      <aside className="hidden lg:flex lg:h-screen lg:w-[44%] xl:w-[46%] relative z-10">
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#041730] via-[#082B59] to-[#084A69] px-8 xl:px-11 py-6 text-white">
          <div className="pointer-events-none absolute inset-0 portal-cross-grid opacity-60" />
          <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#00A99D]/25 blur-[95px]" />

          <div className="relative z-10 flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center rounded-2xl bg-white px-3.5 py-2 shadow-lg ring-1 ring-white/60"
            >
              <img
                src="/images/Q%20Techx%20Hospital%20Healthcare%20Logo.png"
                alt="Q Techx Hospital"
                className="h-10 w-auto object-contain"
              />
            </Link>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs text-[#E5F8F6] ring-1 ring-white/15 backdrop-blur-md">
              <ShieldCheck className="h-3.5 w-3.5 text-[#35C9B9]" />
              Secure Registration
            </div>
          </div>

          <div className="relative z-10 flex flex-col gap-6">
            <div>
              <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#35C9B9]">
                <HeartPulse className="h-3.5 w-3.5" />
                Patient Portal
              </p>
              <h1 className="mt-3 max-w-md text-[38px] xl:text-[44px] font-extrabold leading-[1.08] tracking-tight">
                Your care journey
                <span className="block bg-gradient-to-r from-[#35C9B9] via-[#5CD9CC] to-[#7CCBF2] bg-clip-text text-transparent">
                  starts here.
                </span>
              </h1>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-[#CBDCEB]">
                Create one secure account to access appointments, medical records,
                prescriptions, and patient services.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                ["Appointment access", "Manage visits in one place"],
                ["Private records", "Protected patient information"],
              ].map(([title, description]) => (
                <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.07] p-4 backdrop-blur-md">
                  <p className="text-sm font-bold text-white">{title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#B8CEDF]">{description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between text-[11px] text-[#9EB9D0]">
            <span>Q Techx Hospital</span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3 w-3 text-[#35C9B9]" />
              Protected account setup
            </span>
          </div>
        </div>
      </aside>

      <main className="relative z-10 flex min-h-screen flex-1 flex-col portal-dot-grid">
        <header className="flex items-center justify-between px-5 py-4 sm:px-10 lg:px-12">
          <Link to="/" className="inline-flex items-center lg:hidden" aria-label="Q Techx Hospital home">
            <img
              src="/images/Q%20Techx%20Hospital%20Healthcare%20Logo.png"
              alt="Q Techx Hospital"
              className="h-11 w-auto object-contain"
            />
          </Link>
          <Link
            to="/"
            className="hidden lg:inline-flex items-center gap-2 rounded-full border border-[#DCE9EF] bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-[#082B59] shadow-sm backdrop-blur-sm"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE9EF] bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-[#082B59] shadow-sm"
          >
            Sign in
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </header>

        <section className="mx-auto flex w-full max-w-[520px] flex-1 items-center px-5 pb-6 sm:px-8 lg:px-10">
          <div className="w-full rounded-[26px] border border-[#DCE9EF] bg-white p-6 sm:p-8 shadow-[0_24px_65px_-28px_rgba(8,43,89,0.24)]">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#082B59] to-[#00A99D] text-white shadow-md shadow-[#00A99D]/20">
                <User className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#00877F]">
                  New patient account
                </p>
                <h2 className="mt-0.5 text-[24px] font-extrabold tracking-tight text-[#082B59]">
                  Create your account
                </h2>
              </div>
            </div>

            <form onSubmit={submitRegistration} className="space-y-4">
              <div>
                <label htmlFor="register-username" className="mb-1.5 block text-sm font-semibold text-[#455A70]">
                  Full name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#718096]" />
                  <input
                    id="register-username"
                    name="username"
                    value={form.username}
                    onChange={handleChange}
                    placeholder="Enter your full name"
                    className={inputClass}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="register-email" className="mb-1.5 block text-sm font-semibold text-[#455A70]">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#718096]" />
                    <input
                      id="register-email"
                      name="email"
                      type="email"
                      value={form.email}
                      onChange={handleChange}
                      placeholder="name@email.com"
                      className={inputClass}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="register-phone" className="mb-1.5 block text-sm font-semibold text-[#455A70]">
                    Mobile number
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#718096]" />
                    <input
                      id="register-phone"
                      name="phone"
                      value={form.phone}
                      onChange={handleChange}
                      placeholder="+91 98765 43210"
                      className={inputClass}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="register-password" className="mb-1.5 block text-sm font-semibold text-[#455A70]">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#718096]" />
                    <input
                      id="register-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      value={form.password}
                      onChange={handleChange}
                      placeholder="Create password"
                      className={`${inputClass} pr-12`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#718096] hover:text-[#00A99D]"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="register-confirm-password" className="mb-1.5 block text-sm font-semibold text-[#455A70]">
                    Confirm password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#718096]" />
                    <input
                      id="register-confirm-password"
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      value={form.confirmPassword}
                      onChange={handleChange}
                      placeholder="Repeat password"
                      className={`${inputClass} pr-12`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((current) => !current)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#718096] hover:text-[#00A99D]"
                      aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                    >
                      {showConfirmPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#082B59] to-[#087EBD] text-sm font-bold text-white shadow-lg shadow-[#087EBD]/20 transition-all hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? "Creating account..." : "Create patient account"}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>

              <p className="text-center text-sm text-[#64748B]">
                Already have an account?{" "}
                <Link to="/login" className="font-bold text-[#00877F] hover:underline">
                  Sign in
                </Link>
              </p>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}

export default Register;
