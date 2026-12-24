import LoginForm from "@/components/admin/LoginForm";

export default function LoginPage() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-6 px-5 py-10">
      <h1 className="font-display text-3xl">Administration</h1>
      <LoginForm />
    </main>
  );
}
