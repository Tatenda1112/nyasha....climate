import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../hooks/useAuth";

type LoginForm = {
  email: string;
  password: string;
};

export default function Login() {
  const { register, handleSubmit } = useForm<LoginForm>({
    defaultValues: { email: "", password: "" }
  });
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");

  const onSubmit = async (values: LoginForm) => {
    setError("");
    try {
      await login(values.email, values.password);
      navigate("/dashboard");
    } catch (err) {
      const message =
        (err as { response?: { data?: { detail?: string } }; message?: string })?.response?.data?.detail ||
        (err as { message?: string })?.message ||
        "Login failed. Please try again.";
      setError(message);
    }
  };

  return (
    <div className="login-page">
      <div className="login">
        <div className="login-l">
          <div className="login-eyebrow">HARARE INSTITUTE OF TECHNOLOGY</div>
          <div className="login-title">Climate Risk & Crop Insurance Modelling System</div>
          <div className="login-sub">Zimbabwe Smallholder Agricultural Research Platform</div>
          <div className="login-bottom">Financial Engineering · BSc Honours · 2026</div>
        </div>
        <div className="login-r">
          <form className="lf-wrap" onSubmit={handleSubmit(onSubmit)}>
            <h3>Sign in</h3>
            <p>Access the research platform</p>
            <div className="field">
              <label>Email address</label>
              <input placeholder="Email address" {...register("email", { required: true })} />
            </div>
            <div className="field">
              <label>Password</label>
              <input type="password" placeholder="Password" {...register("password", { required: true })} />
            </div>
            {error ? <div className="error-text">{error}</div> : null}
            <button className="btn-dark" type="submit">Continue</button>
            <div className="login-note">Access restricted to authorised researchers</div>
          </form>
        </div>
      </div>
    </div>
  );
}
