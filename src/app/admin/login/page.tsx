import LoginForm from "@/components/admin/LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  // ?e=1 : connexion sans rôle (déconnexion automatique) : même message générique qu'un mauvais mot de passe.
  const refuse = (await searchParams).e === "1";
  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-6 px-5 py-10">
      <h1 className="font-display text-3xl">Administration</h1>
      <LoginForm erreurInitiale={refuse ? "Identifiants incorrects" : undefined} />
    </main>
  );
}
