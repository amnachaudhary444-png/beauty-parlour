import type { Metadata } from "next";
import { RegisterForm } from "../auth-forms";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <div className="w-full max-w-md space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Create your salon workspace</h2>
        <p className="text-sm text-muted-foreground">You&apos;ll be the owner. Invite your team later from Settings.</p>
      </div>
      <RegisterForm />
    </div>
  );
}
