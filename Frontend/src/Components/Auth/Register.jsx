import { useState, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  HeartPulse,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import api from "../../api";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const TRUST_ITEMS = [
  { icon: ShieldCheck, label: "Private Records" },
  { icon: CalendarCheck, label: "Easy Appointments" },
  { icon: HeartPulse, label: "Connected Care" },
];

const STRENGTH_META = [
  { label: "", color: "text-white/50", bar: "bg-white/15" },
  { label: "Weak", color: "text-rose-300", bar: "bg-rose-400" },
  { label: "Fair", color: "text-amber-300", bar: "bg-amber-400" },
  { label: "Good", color: "text-sky-300", bar: "bg-sky-400" },
  { label: "Strong", color: "text-[#5FE3D4]", bar: "bg-[#35C9B9]" },
];

function getPasswordStrength(password) {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return Math.min(4, Math.max(1, Math.ceil((score / 5) * 4)));
}

function validateFields(values) {
  const errors = {};
  const username = values.username.trim();
  const email = values.email.trim().toLowerCase();
  const phone = values.phone.trim();
  const password = values.password;

  if (username.length < 2 || username.length > 120) {
    errors.username = "Enter your full name (2–120 characters).";
  }
  if (!EMAIL_REGEX.test(email) || email.length > 191) {
    errors.email = "Enter a valid email address.";
  }
  if (phone.length < 6 || phone.length > 32) {
    errors.phone = "Enter a valid mobile number.";
  }
  if (password.length < 8 || password.length > 72) {
    errors.password = "Use between 8 and 72 characters.";
  }
  if (!values.confirmPassword) {
    errors.confirmPassword = "Confirm your password.";
  } else if (password !== values.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}

function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isHospitalRegistration = searchParams.get("type") === "hospital";

  const [form, setForm] = useState({
    username: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const passwordStrength = useMemo(
    () => getPasswordStrength(form.password),
    [form.password]
  );

  const passwordsMatch =
    Boolean(form.confirmPassword) && form.password === form.confirmPassword;

  const handleChange = (event) => {
    const { name, value } = event.target;
    if (errorMessage) setErrorMessage("");
    if (fieldErrors[name] || (name === "password" && fieldErrors.confirmPassword)) {
      setFieldErrors((prev) => ({
        ...prev,
        [name]: "",
        ...(name === "password" ? { confirmPassword: "" } : {}),
      }));
    }
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleCapsLock = (event) => {
    if (typeof event.getModifierState === "function") {
      setCapsLockOn(event.getModifierState("CapsLock"));
    }
  };

  const submitRegistration = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const errors = validateFields(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorMessage(Object.values(errors)[0]);
      return;
    }

    setFieldErrors({});
    setErrorMessage("");
    setSubmitting(true);
    try {
      await api.post("/auth/register", {
        username: form.username.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        password: form.password,
      });
      toast.success("Registration successful! Please sign in.");
      navigate("/login");
    } catch (error) {
      const msg =
        error.response?.data?.message ||
        "Unable to create your account. Please try again.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const getInputClass = (hasError, extraPadding = "pr-4") =>
    `portal-dark-input h-12 [@media(min-height:780px)]:h-[54px] w-full rounded-xl border bg-white/[0.08] pl-11 ${extraPadding} text-sm font-medium text-white placeholder:text-white/50 backdrop-blur-md outline-none transition-all duration-150 focus:bg-white/[0.14] focus:ring-4 ${
      hasError
        ? "border-rose-400/75 hover:border-rose-400 focus:border-rose-300 focus:ring-rose-400/20"
        : "border-white/20 hover:border-white/35 focus:border-[#5FE3D4] focus:ring-[#35C9B9]/20"
    }`;

  const strengthInfo = STRENGTH_META[passwordStrength];

  return (
    <div className="font-portal flex min-h-screen w-full bg-[#041730] text-[#1E293B] selection:bg-[#00877F] selection:text-white">
      {/* LEFT PANEL — Full-bleed 100vh editorial healthcare photography */}
      <aside className="relative hidden lg:flex lg:w-[50%] xl:w-[52%] lg:h-screen lg:sticky lg:top-0 overflow-hidden bg-[#051B3A]">
        <img
          src="/images/register-hero.jpg"
          alt="Q Techx Hospital patient coordinator welcoming a patient in the modern atrium"
          className="absolute inset-0 h-full w-full object-cover object-[50%_38%]"
        />

        {/* Smooth Cinematic Top & Bottom Navy Scrims */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(4,23,48,0.42) 0%, rgba(4,23,48,0.06) 24%, rgba(4,23,48,0.16) 46%, rgba(6,35,72,0.78) 68%, rgba(4,23,48,0.97) 100%)",
          }}
        />
        {/* Subtle Teal Atmospheric Edge Tint */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#00877F]/25 via-transparent to-transparent" />

        {/* Overlay Content Container */}
        <div className="relative z-10 flex h-full w-full flex-col justify-between p-7 xl:p-10 text-white">
          {/* Top Bar */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <Link
                to="/"
                className="inline-flex items-center rounded-2xl border border-white/55 bg-white/45 px-4 py-2 shadow-[0_12px_32px_-12px_rgba(4,23,48,0.45)] ring-1 ring-inset ring-white/40 backdrop-blur-xl transition-all duration-200 hover:scale-[1.02] hover:bg-white/55"
                aria-label="Q Techx Hospital home"
              >
                <img
                  src="/images/Q%20Techx%20Hospital%20Healthcare%20Logo.png"
                  alt="Q Techx Hospital — Your Health Our Priority"
                  className="h-11 [@media(min-height:820px)]:h-12 w-auto object-contain"
                />
              </Link>

              <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#041730]/35 px-3.5 py-1.5 text-xs font-medium text-white/95 ring-1 ring-inset ring-white/10 backdrop-blur-xl">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#35C9B9] opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#35C9B9]" />
                </span>
                Secure Registration
              </div>
            </div>

            {/* Quiet portal capability badges on taller screens */}
            <div className="hidden [@media(min-height:800px)]:flex flex-wrap items-center gap-2">
              {[
                "24/7 Online Access",
                "Encrypted Health Records",
                "All-in-One Patient Portal",
              ].map((badge) => (
                <span
                  key={badge}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#041730]/30 px-3 py-1 text-[11px] font-medium text-white/90 ring-1 ring-inset ring-white/10 backdrop-blur-xl"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#5FE3D4]" aria-hidden="true" />
                  {badge}
                </span>
              ))}
            </div>
          </div>

          {/* Bottom Editorial Headline & Quiet Trust Strip */}
          <div className="max-w-xl animate-portal-enter">
            <div className="mb-3 flex items-center gap-2.5">
              <span className="h-[2px] w-7 rounded-full bg-[#35C9B9]" />
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#7BE9DD]">
                Patient Onboarding
              </p>
            </div>

            <h1 className="text-[30px] [@media(min-height:820px)]:text-[42px] font-bold leading-[1.1] tracking-[-0.025em] text-white">
              Your care journey,
              <br />
              <span className="text-[#5FE3D4]">starts in one place.</span>
            </h1>

            <p className="mt-2.5 max-w-lg text-[13.5px] [@media(min-height:820px)]:text-[14.5px] leading-relaxed text-white/80">
              Create one protected account to book appointments, view lab reports,
              manage prescriptions, and stay connected with your Q Techx Hospital care team.
            </p>

            {/* Quick 3-step patient onboarding highlights */}
            <div className="mt-4 hidden [@media(min-height:740px)]:grid grid-cols-3 gap-2.5">
              {[
                { step: "01", title: "Quick setup", desc: "Ready in under a minute" },
                { step: "02", title: "Book visits", desc: "Pick your specialist" },
                { step: "03", title: "Track care", desc: "Labs & prescriptions" },
              ].map(({ step, title, desc }) => (
                <div
                  key={step}
                  className="rounded-xl border border-white/20 bg-[#041730]/35 px-3 py-2 ring-1 ring-inset ring-white/10 backdrop-blur-xl"
                >
                  <p className="text-[10px] font-bold tracking-[0.14em] text-[#5FE3D4]">
                    {step}
                  </p>
                  <p className="mt-0.5 text-[12px] font-semibold text-white">
                    {title}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-white/70">
                    {desc}
                  </p>
                </div>
              ))}
            </div>

            {/* Included account features checklist */}
            <ul className="mt-3.5 hidden [@media(min-height:800px)]:grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12px] font-medium text-white/85">
              {[
                "Digital appointment scheduling",
                "Prescriptions & lab results",
                "Family profile management",
                "Visit history & billing receipts",
              ].map((feature) => (
                <li key={feature} className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#5FE3D4]" aria-hidden="true" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/15 pt-3.5 text-[13px] font-medium text-white/90">
              {TRUST_ITEMS.map(({ icon: Icon, label }) => (
                <div key={label} className="inline-flex items-center gap-2">
                  <Icon className="h-4 w-4 text-[#5FE3D4]" aria-hidden="true" />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* RIGHT PANEL — Crisp gridded loginright.png with frosted glass card matching Login */}
      <main className="relative flex min-h-screen lg:h-screen flex-1 overflow-x-hidden overflow-y-auto lg:border-l lg:border-white/10">
        <img
          src="/images/loginright.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 h-full w-full object-cover object-center lg:absolute"
        />

        {/* Keep loginright.png sharp behind the frosted glass card */}
        <div
          className="pointer-events-none fixed inset-0 lg:absolute"
          style={{
            background:
              "radial-gradient(ellipse at 50% 50%, rgba(4,23,48,0.04) 0%, rgba(4,23,48,0.28) 100%)",
          }}
        />

        {/* Full-Width Glass Form Column */}
        <section className="relative z-10 flex min-h-full w-full flex-col px-5 py-6 sm:px-8 md:px-12 lg:px-9 xl:px-12 animate-portal-enter">
          {/* Mobile Brand Header */}
          <div className="mb-5 flex items-center justify-between lg:hidden">
            <Link
              to="/"
              className="inline-flex items-center rounded-2xl border border-white/55 bg-white/45 px-3.5 py-1.5 shadow-[0_10px_28px_-10px_rgba(2,12,28,0.45)] ring-1 ring-inset ring-white/40 backdrop-blur-xl transition-colors duration-200 hover:bg-white/55"
              aria-label="Q Techx Hospital home"
            >
              <img
                src="/images/Q%20Techx%20Hospital%20Healthcare%20Logo.png"
                alt="Q Techx Hospital"
                className="h-10 sm:h-11 w-auto object-contain"
              />
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#041730]/35 px-3 py-1.5 text-[11px] font-semibold text-white/95 ring-1 ring-inset ring-white/10 backdrop-blur-xl">
              <ShieldCheck className="h-3.5 w-3.5 text-[#5FE3D4]" aria-hidden="true" />
              Secure Signup
            </span>
          </div>

          {/* Mobile Hero Card */}
          <div className="relative mb-6 overflow-hidden rounded-2xl border border-white/20 shadow-[0_18px_40px_-15px_rgba(2,12,28,0.65)] lg:hidden">
            <img
              src="/images/register-hero.jpg"
              alt="Q Techx Hospital patient coordinator welcoming a patient"
              className="block aspect-[16/9] sm:aspect-[16/10] w-full object-cover object-[50%_52%]"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#041730]/85 to-transparent" />
            <p className="absolute bottom-3 left-4 text-xs font-semibold tracking-wide text-white">
              Your Health, Our Priority
            </p>
          </div>

          {/* Full-Width Frosted Glass Card (matching Login.jsx) */}
          <div className="relative my-auto w-full overflow-hidden rounded-[26px] border border-white/20 bg-gradient-to-br from-white/[0.12] via-[#072346]/48 to-[#041730]/58 p-6 sm:p-8 lg:[@media(min-height:800px)]:p-9 xl:[@media(min-height:800px)]:p-10 shadow-[0_32px_80px_-20px_rgba(0,10,24,0.78)] ring-1 ring-inset ring-white/[0.12] backdrop-blur-2xl">
            {/* Specular glass top edge & soft corner sheen */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5FE3D4]/85 to-transparent" />
            <div className="pointer-events-none absolute -top-24 -left-24 h-60 w-60 rounded-full bg-[#35C9B9]/[0.12] blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -right-24 h-60 w-60 rounded-full bg-[#087EBD]/[0.14] blur-3xl" />

            <div className="relative z-10 mb-5 [@media(min-height:780px)]:mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="mb-2 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#5FE3D4]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#5FE3D4] shadow-[0_0_8px_#5FE3D4]" />
                  {isHospitalRegistration ? "Hospital Registration" : "Secure Registration"}
                </p>
                <h2 className="text-[28px] [@media(min-height:780px)]:text-[34px] font-bold tracking-[-0.025em] text-white leading-tight">
                  {isHospitalRegistration ? "Register your hospital" : "Create your account"}
                </h2>
                <p className="mt-1.5 text-sm [@media(min-height:780px)]:text-[15px] text-[#C5DBED]">
                  {isHospitalRegistration
                    ? "Submit your hospital administrator details for approval."
                    : "Register with your hospital details to get started."}
                </p>
              </div>
              <Link
                to="/"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-white/85 backdrop-blur-sm transition-all duration-150 hover:border-white/30 hover:bg-white/[0.12] hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Home
              </Link>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="relative z-10 mb-4 flex items-start gap-2.5 rounded-xl border border-red-400/40 bg-red-500/20 px-4 py-3 text-[13px] font-medium text-red-100 backdrop-blur-md"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
                <span className="leading-snug">{errorMessage}</span>
              </div>
            )}

            <form
              onSubmit={submitRegistration}
              className="relative z-10 w-full space-y-3.5 [@media(min-height:780px)]:space-y-4"
              noValidate
            >
              {/* Full Name */}
              <div>
                <label
                  htmlFor="register-username"
                  className="mb-1.5 block text-[13px] font-semibold text-white/95"
                >
                  Full name
                </label>
                <div className="relative group">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[#9DC0DB] transition-colors group-focus-within:text-[#5FE3D4]">
                    <User className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <input
                    id="register-username"
                    name="username"
                    type="text"
                    autoComplete="name"
                    value={form.username}
                    onChange={handleChange}
                    placeholder="Enter your full name"
                    aria-invalid={Boolean(fieldErrors.username)}
                    aria-describedby={fieldErrors.username ? "register-username-error" : undefined}
                    className={getInputClass(Boolean(fieldErrors.username), "pr-11")}
                    required
                  />
                  {form.username && (
                    <button
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({ ...prev, username: "" }));
                        if (fieldErrors.username) {
                          setFieldErrors((prev) => ({ ...prev, username: "" }));
                        }
                        if (errorMessage) setErrorMessage("");
                      }}
                      aria-label="Clear full name"
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-white/60 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                {fieldErrors.username && (
                  <p id="register-username-error" className="mt-1 text-[11px] font-medium text-rose-300">
                    {fieldErrors.username}
                  </p>
                )}
              </div>

              {/* Email & Mobile Number */}
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="register-email"
                    className="mb-1.5 block text-[13px] font-semibold text-white/95"
                  >
                    Email address
                  </label>
                  <div className="relative group">
                    <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[#9DC0DB] transition-colors group-focus-within:text-[#5FE3D4]">
                      <Mail className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <input
                      id="register-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={handleChange}
                      placeholder="name@email.com"
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
                      className={getInputClass(Boolean(fieldErrors.email))}
                      required
                    />
                  </div>
                  {fieldErrors.email && (
                    <p id="register-email-error" className="mt-1 text-[11px] font-medium text-rose-300">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="register-phone"
                    className="mb-1.5 block text-[13px] font-semibold text-white/95"
                  >
                    Mobile number
                  </label>
                  <div className="relative group">
                    <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[#9DC0DB] transition-colors group-focus-within:text-[#5FE3D4]">
                      <Phone className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <input
                      id="register-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={form.phone}
                      onChange={handleChange}
                      placeholder="+91 98765 43210"
                      aria-invalid={Boolean(fieldErrors.phone)}
                      aria-describedby={fieldErrors.phone ? "register-phone-error" : undefined}
                      className={getInputClass(Boolean(fieldErrors.phone))}
                      required
                    />
                  </div>
                  {fieldErrors.phone && (
                    <p id="register-phone-error" className="mt-1 text-[11px] font-medium text-rose-300">
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>
              </div>

              {/* Password & Confirm Password */}
              <div>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="register-password"
                      className="mb-1.5 block text-[13px] font-semibold text-white/95"
                    >
                      Password
                    </label>
                    <div className="relative group">
                      <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[#9DC0DB] transition-colors group-focus-within:text-[#5FE3D4]">
                        <Lock className="h-[18px] w-[18px]" aria-hidden="true" />
                      </span>
                      <input
                        id="register-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={form.password}
                        onChange={handleChange}
                        onKeyUp={handleCapsLock}
                        onKeyDown={handleCapsLock}
                        onBlur={() => setCapsLockOn(false)}
                        placeholder="Min. 8 characters"
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby="register-password-hint"
                        className={getInputClass(Boolean(fieldErrors.password), "pr-12")}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((current) => !current)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-white/65 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
                        ) : (
                          <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="register-confirm-password"
                      className="mb-1.5 block text-[13px] font-semibold text-white/95"
                    >
                      Confirm password
                    </label>
                    <div className="relative group">
                      <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[#9DC0DB] transition-colors group-focus-within:text-[#5FE3D4]">
                        <Lock className="h-[18px] w-[18px]" aria-hidden="true" />
                      </span>
                      <input
                        id="register-confirm-password"
                        name="confirmPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={form.confirmPassword}
                        onChange={handleChange}
                        onKeyUp={handleCapsLock}
                        onKeyDown={handleCapsLock}
                        onBlur={() => setCapsLockOn(false)}
                        placeholder="Repeat password"
                        aria-invalid={Boolean(fieldErrors.confirmPassword)}
                        aria-describedby="register-password-hint"
                        className={getInputClass(Boolean(fieldErrors.confirmPassword), "pr-12")}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((current) => !current)}
                        aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-white/65 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
                        ) : (
                          <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Constant-height strength & match feedback row */}
                <div
                  id="register-password-hint"
                  className="mt-2 flex min-h-[18px] flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px]"
                >
                  {fieldErrors.password ? (
                    <span className="font-medium text-rose-300">
                      {fieldErrors.password}
                    </span>
                  ) : form.password ? (
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1" aria-hidden="true">
                        {[1, 2, 3, 4].map((segment) => (
                          <span
                            key={segment}
                            className={`h-1 w-6 rounded-full transition-colors duration-200 ${
                              segment <= passwordStrength
                                ? strengthInfo.bar
                                : "bg-white/15"
                            }`}
                          />
                        ))}
                      </div>
                      <span className={`font-semibold ${strengthInfo.color}`}>
                        {strengthInfo.label} password
                      </span>
                    </div>
                  ) : (
                    <span className="text-[#9DC0DB]/85">
                      Use 8–72 characters with letters and numbers.
                    </span>
                  )}

                  {capsLockOn ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Caps Lock is on
                    </span>
                  ) : fieldErrors.confirmPassword ? (
                    <span className="font-medium text-rose-300">
                      {fieldErrors.confirmPassword}
                    </span>
                  ) : form.confirmPassword ? (
                    passwordsMatch ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#5FE3D4]">
                        <Check className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden="true" />
                        Passwords match
                      </span>
                    ) : (
                      <span className="font-semibold text-rose-300">
                        Passwords do not match
                      </span>
                    )
                  ) : null}
                </div>
              </div>

              {/* Primary Gradient Submit Button — refined medical teal-to-blue gradient */}
              <div className="pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="group relative flex h-11 [@media(min-height:780px)]:h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-gradient-to-r from-[#009E93] via-[#008EA8] to-[#0872B2] text-[15px] font-semibold tracking-[0.01em] text-white shadow-[0_10px_24px_-10px_rgba(0,158,147,0.52),inset_0_1px_0_rgba(255,255,255,0.26)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-[1.06] hover:shadow-[0_14px_28px_-10px_rgba(0,169,157,0.6),inset_0_1px_0_rgba(255,255,255,0.32)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Creating account...
                    </>
                  ) : (
                    <>
                      Create Account
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </>
                  )}
                </button>
              </div>
            </form>

            <p className="relative z-10 mt-6 text-center text-sm text-[#C5DBED]">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold text-[#5FE3D4] transition-colors hover:text-white hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

export default Register;
