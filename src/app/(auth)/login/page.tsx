import LoginForm from "./login-form";

// Rendered on demand: the form's Supabase client needs runtime env vars, so we
// opt out of static prerendering (keeps keyless builds green; Vercel supplies
// env at request time).
export const dynamic = "force-dynamic";

export default function LoginPage() {
  return <LoginForm />;
}
