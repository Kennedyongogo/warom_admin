import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../../auth.js";
import { showError, showSuccess, showWarning } from "../../utils/swal.js";
import "./Login.css";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") || "";

  const [form, setForm] = useState({ password: "", confirmPassword: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const errors = useMemo(() => {
    const next = {};
    if (!form.password) next.password = "Enter a new password.";
    else if (form.password.length < 6) next.password = "Use at least 6 characters.";
    if (!form.confirmPassword) next.confirmPassword = "Confirm the new password.";
    else if (form.password !== form.confirmPassword) next.confirmPassword = "Passwords do not match.";
    return next;
  }, [form]);

  const onSubmit = async (event) => {
    event.preventDefault();
    if (!token) {
      await showError("Reset link missing", "Open the password reset link from your email.");
      return;
    }
    if (Object.keys(errors).length) {
      await showWarning("Check your details", Object.values(errors).join(" "));
      return;
    }

    setSubmitting(true);
    try {
      await api("/api/admin/reset-password", {
        method: "POST",
        body: { token, password: form.password },
      });
      await showSuccess("Password updated", "You can sign in with your new password.");
      navigate("/", { replace: true });
    } catch (error) {
      await showError("Couldn't reset password", error.message || "Please request a new link.");
      setSubmitting(false);
    }
  };

  return (
    <main className="login">
      <section className="login__panel">
        <div className="login__inner">
          <div className="login__brand">
            <img className="login__logo" src="/images/warom-logo.png" alt="WAROM" />
          </div>

          <div className="login__card">
            <header className="login__header">
              <span className="login__eyebrow">
                <span className="login__eyebrow-dot" aria-hidden="true" />
                Admin password reset
              </span>
              <h1 className="login__title">
                Choose a new <em>password</em>
              </h1>
              <p className="login__subtitle">
                This link works once and expires after 1 hour.
              </p>
            </header>

            <form className="login__form" onSubmit={onSubmit} noValidate>
              <div className="login__field">
                <div className="login__label-row">
                  <label htmlFor="new-password" className="login__label">
                    New password
                  </label>
                </div>
                <div className="login__control">
                  <input
                    id="new-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Enter a new password"
                    value={form.password}
                    onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
                  />
                  <button
                    type="button"
                    className="login__reveal"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <div className="login__field">
                <div className="login__label-row">
                  <label htmlFor="confirm-password" className="login__label">
                    Confirm password
                  </label>
                </div>
                <div className="login__control">
                  <input
                    id="confirm-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Re-enter the new password"
                    value={form.confirmPassword}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, confirmPassword: event.target.value }))
                    }
                  />
                </div>
              </div>

              <button type="submit" className="login__submit" disabled={submitting || !token}>
                <span className="login__submit-label">
                  {submitting ? "Saving…" : "Save new password"}
                </span>
              </button>
            </form>

            <p className="login__secure">
              <Link to="/" className="login__link">
                Back to sign in
              </Link>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
