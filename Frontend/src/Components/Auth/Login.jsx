import { useState, useContext, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { GoogleLogin } from "@react-oauth/google";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Clock,
  Eye,
  EyeOff,
  HelpCircle,
  Loader2,
  Lock,
  ShieldCheck,
  Stethoscope,
  User,
  X,
} from "lucide-react";
import api from "../../api";
import { AuthContext } from "../../PrivateRouter/AuthContext";
import NewHospital from "./NewHospital";

const REMEMBERED_IDENTIFIER_KEY = "qtechx_remembered_identifier";

const TRUST_ITEMS = [
  { icon: ShieldCheck, label: "Encrypted Access" },
  { icon: Stethoscope, label: "Unified Records" },
  { icon: Clock, label: "24/7 Operations" },
];

function Login() {
  const navigate = useNavigate();
  const { login } = useContext(AuthContext);
  const googleWrapperRef = useRef(null);

  const [form, setForm] = useState(() => ({
    identifier: localStorage.getItem(REMEMBERED_IDENTIFIER_KEY) || "",
    password: "",
  }));
  const [rememberMe, setRememberMe] = useState(() =>
    Boolean(localStorage.getItem(REMEMBERED_IDENTIFIER_KEY))
  );
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [googleBtnWidth, setGoogleBtnWidth] = useState(360);
  const [newHospitalOpen, setNewHospitalOpen] = useState(false);
  const [hospitalPlans, setHospitalPlans] = useState([]);
  const [hospitalSubmitting, setHospitalSubmitting] = useState(false);

  useEffect(() => {
    if (!newHospitalOpen) return;
    api.get("/public/subscription-plans", { params: { pageSize: 50, status: "active", planType: "trial" } })
      .then(({ data }) => {
        const list = Array.isArray(data?.plans) ? data.plans : [];
        setHospitalPlans(
          list.filter((plan) => {
            const type = String(plan?.plan_type || "").trim().toLowerCase();
            return type === "trial" || (type !== "lifetime" && Number(plan?.trial_days) > 0);
          })
        );
      })
      .catch((error) => {
        console.error("Could not load hospital trial plans:", error);
        setHospitalPlans([]);
      });
  }, [newHospitalOpen]);

  // Keep Google's fixed-pixel button aligned cleanly to the form column width
  useEffect(() => {
    const el = googleWrapperRef.current;
    if (!el) return;

    const updateWidth = () => {
      const measured = Math.floor(el.getBoundingClientRect().width);
      if (measured > 0) {
        setGoogleBtnWidth(Math.min(400, Math.max(200, measured)));
      }
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Close support or new hospital modal on Escape
  useEffect(() => {
    if (!showSupportModal && !newHospitalOpen) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        if (showSupportModal) setShowSupportModal(false);
        else if (newHospitalOpen && !hospitalSubmitting) setNewHospitalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showSupportModal, newHospitalOpen, hospitalSubmitting]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (errorMessage) setErrorMessage("");
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleCapsLock = (e) => {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  };

  const navigateAfterAuth = (user) => {
    const role = String(user?.role || "").toLowerCase();
    if (role === "superadmin") {
      navigate("/superadmin", { replace: true });
    } else if (role === "admin") {
      navigate("/admin", { replace: true });
    } else if (role === "receptionist") {
      navigate("/receptionist", { replace: true });
    } else if (role === "doctor") {
      navigate("/doctor", { replace: true });
    } else if (role === "pharmacist") {
      navigate("/pharmacist", { replace: true });
    } else if (role === "lab technician" || role === "lab_technician" || role === "labtechnician") {
      navigate("/lab-technician", { replace: true });
    } else {
      navigate("/", { replace: true });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedIdentifier = form.identifier.trim();
    if (!trimmedIdentifier || !form.password) {
      setErrorMessage("Please enter your username, email, or mobile number and password.");
      return;
    }

    setErrorMessage("");
    setSubmitting(true);
    try {
      const res = await api.post("/auth/login", {
        identifier: trimmedIdentifier,
        password: form.password,
      });

      if (rememberMe) {
        localStorage.setItem(REMEMBERED_IDENTIFIER_KEY, trimmedIdentifier);
      } else {
        localStorage.removeItem(REMEMBERED_IDENTIFIER_KEY);
      }

      login(res.data.user, res.data.token);
      toast.success("Welcome back to Q Techx Hospital.");
      navigateAfterAuth(res.data.user);
    } catch (error) {
      console.error("Login Error:", error);
      const msg =
        error.response?.data?.message || "Unable to sign in. Please verify your credentials.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setErrorMessage("");
    try {
      const res = await api.post("/auth/google-login", {
        credential: credentialResponse.credential,
      });
      login(res.data.user, res.data.token);
      toast.success("Signed in with Google.");
      navigateAfterAuth(res.data.user);
    } catch (error) {
      console.error("Google Login Error:", error);
      const msg =
        error.response?.data?.message || error.message || "Google sign-in failed.";
      setErrorMessage(msg);
      toast.error(msg);
    }
  };

  const submitNewHospital = async (payload) => {
    if (hospitalSubmitting) return;
    setHospitalSubmitting(true);
    try {
      const { subscription, credentials, documents, ...shop } = payload;
      const formData = new FormData();
      formData.append("payload", JSON.stringify({
        ...shop,
        ...(credentials ? { credentials } : {}),
        ...(subscription ? { subscription } : {}),
      }));
      Object.entries(documents || {}).forEach(([fieldName, value]) => {
        if (Array.isArray(value)) {
          value.forEach((file) => formData.append(fieldName, file));
        } else if (value) {
          formData.append(fieldName, value);
        }
      });
      await api.post("/public/hospital-branches", formData);
      toast.success("Hospital registration submitted for Super Admin approval.");
      setNewHospitalOpen(false);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not submit hospital registration.");
    } finally {
      setHospitalSubmitting(false);
    }
  };

  return (
    <div className="font-portal flex min-h-screen w-full bg-[#041730] text-[#1E293B] selection:bg-[#00877F] selection:text-white">
      {/* LEFT PANEL — Full-bleed 100vh editorial healthcare photography */}
      <aside className="relative hidden lg:flex lg:w-[50%] xl:w-[52%] lg:h-screen lg:sticky lg:top-0 overflow-hidden bg-[#051B3A]">
        <img
          src="/images/login-hero.jpg"
          alt="Q Techx Hospital physician and clinician inside the modern atrium"
          className="absolute inset-0 h-full w-full object-cover object-[50%_20%]"
        />

        {/* Smooth Cinematic Top & Bottom Navy Scrims */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(4,23,48,0.42) 0%, rgba(4,23,48,0.06) 24%, rgba(4,23,48,0.18) 48%, rgba(6,35,72,0.82) 74%, rgba(4,23,48,0.97) 100%)",
          }}
        />
        {/* Subtle Teal Atmospheric Edge Tint */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#00877F]/25 via-transparent to-transparent" />

        {/* Overlay Content Container */}
        <div className="relative z-10 flex h-full w-full flex-col justify-between p-7 xl:p-10 text-white">
          {/* Top Bar */}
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
              24/7 Care Systems
            </div>
          </div>

          {/* Bottom Editorial Headline & Quiet Trust Strip */}
          <div className="max-w-xl animate-portal-enter">
            <div className="mb-3 flex items-center gap-2.5">
              <span className="h-[2px] w-7 rounded-full bg-[#35C9B9]" />
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#7BE9DD]">
                Q Techx Hospital Portal
              </p>
            </div>

            <h1 className="text-[30px] [@media(min-height:820px)]:text-[42px] font-bold leading-[1.1] tracking-[-0.025em] text-white">
              Connected care,
              <br />
              <span className="text-[#5FE3D4]">built around every patient.</span>
            </h1>

            <p className="mt-3 max-w-md text-[14px] [@media(min-height:820px)]:text-[15px] leading-relaxed text-white/80">
              One secure workspace for physicians, care teams, and patients — records,
              appointments, and hospital operations in harmony.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-white/15 pt-4 text-[13px] font-medium text-white/90">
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

      {/* RIGHT PANEL — Full-width login form seamlessly over loginright.png */}
      <main className="relative flex min-h-screen lg:h-screen flex-1 flex-col justify-center overflow-x-hidden overflow-y-auto lg:border-l lg:border-white/10">
        <img
          src="/images/loginright.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* Keep loginright.png sharp behind the frosted glass card */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 50% 50%, rgba(4,23,48,0.04) 0%, rgba(4,23,48,0.28) 100%)",
          }}
        />

        {/* Full-Width Glass Form Column */}
        <section className="relative z-10 flex w-full flex-col justify-center px-5 py-6 sm:px-8 md:px-12 lg:px-9 xl:px-12 animate-portal-enter">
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
              Secure Portal
            </span>
          </div>

          {/* Mobile Hero Card */}
          <div className="relative mb-6 overflow-hidden rounded-2xl border border-white/20 shadow-[0_18px_40px_-15px_rgba(2,12,28,0.65)] lg:hidden">
            <img
              src="/images/login-hero.jpg"
              alt="Q Techx Hospital care team"
              className="block aspect-[16/10] w-full object-cover object-[50%_18%]"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#041730]/85 to-transparent" />
            <p className="absolute bottom-3 left-4 text-xs font-semibold tracking-wide text-white">
              Your Health, Our Priority
            </p>
          </div>

          {/* Full-Width Frosted Glass Card */}
          <div className="relative w-full overflow-hidden rounded-[26px] border border-white/20 bg-gradient-to-br from-white/[0.12] via-[#072346]/48 to-[#041730]/58 p-6 sm:p-8 [@media(min-height:800px)]:p-9 xl:[@media(min-height:800px)]:p-10 shadow-[0_32px_80px_-20px_rgba(0,10,24,0.78)] ring-1 ring-inset ring-white/[0.12] backdrop-blur-2xl">
            {/* Specular glass top edge & soft corner sheen */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5FE3D4]/85 to-transparent" />
            <div className="pointer-events-none absolute -top-24 -left-24 h-60 w-60 rounded-full bg-[#35C9B9]/[0.12] blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -right-24 h-60 w-60 rounded-full bg-[#087EBD]/[0.14] blur-3xl" />

            <div className="relative z-10 mb-5 [@media(min-height:760px)]:mb-7 flex items-start justify-between gap-4">
              <div>
                <p className="mb-2 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#5FE3D4]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#5FE3D4] shadow-[0_0_8px_#5FE3D4]" />
                  Secure Sign In
                </p>
                <h2 className="text-[28px] [@media(min-height:760px)]:text-[34px] font-bold tracking-[-0.025em] text-white leading-tight">
                  Welcome back
                </h2>
                <p className="mt-1.5 text-sm [@media(min-height:760px)]:text-[15px] text-[#C5DBED]">
                  Sign in with your hospital account to continue.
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
                className="relative z-10 mb-5 flex items-start gap-2.5 rounded-xl border border-red-400/40 bg-red-500/20 px-4 py-3 text-[13px] font-medium text-red-100 backdrop-blur-md"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
                <span className="leading-snug">{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="relative z-10 w-full space-y-4 [@media(min-height:760px)]:space-y-5" noValidate>
              {/* Username / Email / Mobile */}
              <div>
                <label
                  htmlFor="login-identifier"
                  className="mb-1.5 block text-[13px] font-semibold text-white/95"
                >
                  Username, Email, or Mobile
                </label>
                <div className="relative group">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[#9DC0DB] transition-colors group-focus-within:text-[#5FE3D4]">
                    <User className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <input
                    id="login-identifier"
                    name="identifier"
                    type="text"
                    autoComplete="username"
                    placeholder="Email, username, or mobile"
                    value={form.identifier}
                    onChange={handleChange}
                    className="portal-dark-input h-12 [@media(min-height:760px)]:h-[56px] w-full rounded-xl border border-white/20 bg-white/[0.08] pl-11 pr-11 text-sm font-medium text-white placeholder:text-white/50 backdrop-blur-md outline-none transition-all duration-150 hover:border-white/35 focus:border-[#5FE3D4] focus:bg-white/[0.14] focus:ring-4 focus:ring-[#35C9B9]/20"
                    required
                  />
                  {form.identifier && (
                    <button
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({ ...prev, identifier: "" }));
                        if (errorMessage) setErrorMessage("");
                      }}
                      aria-label="Clear username, email, or mobile"
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-white/60 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-[13px] font-semibold text-white/95"
                >
                  Password
                </label>
                <div className="relative group">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[#9DC0DB] transition-colors group-focus-within:text-[#5FE3D4]">
                    <Lock className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={handleChange}
                    onKeyUp={handleCapsLock}
                    onKeyDown={handleCapsLock}
                    onBlur={() => setCapsLockOn(false)}
                    className="portal-dark-input h-12 [@media(min-height:760px)]:h-[56px] w-full rounded-xl border border-white/20 bg-white/[0.08] pl-11 pr-12 text-sm font-medium text-white placeholder:text-white/50 backdrop-blur-md outline-none transition-all duration-150 hover:border-white/35 focus:border-[#5FE3D4] focus:bg-white/[0.14] focus:ring-4 focus:ring-[#35C9B9]/20"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-white/65 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
                    ) : (
                      <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {capsLockOn && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                    <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Caps Lock is turned on
                  </p>
                )}
              </div>

              {/* Remember me & Forgot password */}
              <div className="flex items-center justify-between pt-0.5">
                <label className="inline-flex cursor-pointer select-none items-center gap-2.5 text-[13px] font-medium text-white/85 transition-colors hover:text-white">
                  <span className="relative flex h-[18px] w-[18px] items-center justify-center">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="peer sr-only"
                    />
                    <span className="h-[18px] w-[18px] rounded-[5px] border border-white/30 bg-white/[0.08] backdrop-blur-sm transition-all peer-checked:border-[#35C9B9] peer-checked:bg-[#00A99D] peer-focus-visible:ring-4 peer-focus-visible:ring-[#35C9B9]/25" />
                    <Check
                      className={`pointer-events-none absolute h-3 w-3 text-white transition-opacity ${
                        rememberMe ? "opacity-100" : "opacity-0"
                      }`}
                      strokeWidth={3}
                      aria-hidden="true"
                    />
                  </span>
                  Remember me
                </label>

                <button
                  type="button"
                  onClick={() => setShowSupportModal(true)}
                  className="text-[13px] font-semibold text-[#5FE3D4] transition-colors hover:text-white hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              {/* Submit Button — refined medical teal-to-blue gradient */}
              <button
                type="submit"
                disabled={submitting}
                className="group relative flex h-11 [@media(min-height:780px)]:h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-gradient-to-r from-[#009E93] via-[#008EA8] to-[#0872B2] text-[15px] font-semibold tracking-[0.01em] text-white shadow-[0_10px_24px_-10px_rgba(0,158,147,0.52),inset_0_1px_0_rgba(255,255,255,0.26)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-[1.06] hover:shadow-[0_14px_28px_-10px_rgba(0,169,157,0.6),inset_0_1px_0_rgba(255,255,255,0.32)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in to Portal
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>

              {/* Divider */}
              <div className="flex items-center gap-4 pt-1">
                <div className="h-px flex-1 bg-white/15" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/55">
                  or continue with
                </span>
                <div className="h-px flex-1 bg-white/15" />
              </div>

              {/* Secondary Actions — aligned side by side */}
              <div className="grid grid-cols-1 items-center gap-3 pt-0.5 sm:grid-cols-2">
                <div
                  ref={googleWrapperRef}
                  className="flex h-10 w-full min-w-0 items-center justify-center drop-shadow-[0_6px_16px_rgba(2,12,28,0.28)]"
                >
                  <GoogleLogin
                    onSuccess={handleGoogleSuccess}
                    onError={() => {
                      const msg = "Google sign-in could not be completed.";
                      setErrorMessage(msg);
                      toast.error(msg);
                    }}
                    type="standard"
                    theme="outline"
                    size="large"
                    shape="rectangular"
                    text="signin_with"
                    width={String(googleBtnWidth)}
                    logo_alignment="center"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setNewHospitalOpen(true)}
                  className="group flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-[#5FE3D4]/40 bg-[#5FE3D4]/12 px-4 text-[13px] font-semibold text-[#DFFBF7] backdrop-blur-md transition-all duration-200 hover:border-[#5FE3D4]/70 hover:bg-[#5FE3D4]/20"
                >
                  <Building2 className="h-4 w-4 shrink-0 text-[#5FE3D4]" aria-hidden="true" />
                  <span className="truncate">Register New Hospital</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </form>

            <p className="relative z-10 mt-6 border-t border-white/10 pt-5 text-center text-sm text-[#C5DBED]">
              New to Q Techx Hospital?{" "}
              <Link
                to="/register"
                className="font-semibold text-[#5FE3D4] transition-colors hover:text-white hover:underline"
              >
                Create an account
              </Link>
            </p>
          </div>
        </section>
      </main>

      {newHospitalOpen && (
        <div
          className="fixed inset-0 z-[120] flex h-screen items-center justify-center overflow-hidden bg-[#041730]/65 p-3 sm:p-6 backdrop-blur-md [height:100dvh]"
          onClick={() => {
            if (!hospitalSubmitting) setNewHospitalOpen(false);
          }}
        >
          <div
            className="relative flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[26px] border border-white/20 bg-gradient-to-br from-white/[0.14] via-[#072346]/62 to-[#041730]/72 shadow-[0_32px_80px_-20px_rgba(0,10,24,0.85)] ring-1 ring-inset ring-white/[0.14] backdrop-blur-2xl animate-portal-enter"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5FE3D4]/85 to-transparent" />
            <div className="pointer-events-none absolute -left-24 -top-24 h-60 w-60 rounded-full bg-[#35C9B9]/[0.14] blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -right-24 h-60 w-60 rounded-full bg-[#087EBD]/[0.16] blur-3xl" />
            <NewHospital
              mode="create"
              plans={hospitalPlans}
              submitting={hospitalSubmitting}
              registrationMode
              onCancel={() => {
                if (!hospitalSubmitting) setNewHospitalOpen(false);
              }}
              onSubmit={submitNewHospital}
            />
          </div>
        </div>
      )}

      {/* Account & Password Help Modal */}
      {showSupportModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#051B3A]/55 p-4 backdrop-blur-sm"
          onClick={() => setShowSupportModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="support-modal-title"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#DCE9EF] bg-white shadow-2xl animate-portal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DCE9EF] bg-[#F5FAFC] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E5F8F6] text-[#00877F]">
                  <HelpCircle className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 id="support-modal-title" className="text-base font-bold text-[#082B59]">
                  Account &amp; Password Help
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSupportModal(false)}
                aria-label="Close help dialog"
                className="rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-[#EAF4FC] hover:text-[#082B59] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4 px-6 py-5 text-sm leading-relaxed text-[#475569]">
              <p>
                For hospital security, password resets are handled directly by your{" "}
                <strong className="font-semibold text-[#082B59]">
                  Q Techx Hospital Administrator or IT Helpdesk
                </strong>
                .
              </p>
              <div className="space-y-2 rounded-xl border border-[#DCE9EF] bg-[#F8FBFD] p-4 text-[13px]">
                <p className="font-semibold text-[#082B59]">When requesting access recovery:</p>
                <ul className="list-disc space-y-1 pl-5 text-[#475569]">
                  <li>Share your registered username, email, or mobile number.</li>
                  <li>Confirm your department or patient profile details.</li>
                  <li>If you signed up with Google, use the Google button directly.</li>
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#DCE9EF] bg-[#F8FBFD] px-6 py-3.5">
              <Link
                to="/register"
                onClick={() => setShowSupportModal(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-[#087EBD] transition-colors hover:bg-[#EAF4FC]"
              >
                Register new account
              </Link>
              <button
                type="button"
                onClick={() => setShowSupportModal(false)}
                className="rounded-xl bg-[#082B59] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#00877F] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Login;
