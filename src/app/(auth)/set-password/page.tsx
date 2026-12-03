import type { Metadata } from "next";
import { SetPasswordForm } from "../auth-forms";

export const metadata: Metadata = { title: "Set your password" };

export default function SetPasswordPage() {
  return (
    <div className="w-full max-w-sm space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Set your password</h2>
        <p className="text-sm text-muted-foreground">Choose a password to finish setting up your account.</p>
      </div>
      <SetPasswordForm />
    </div>
  );
}
