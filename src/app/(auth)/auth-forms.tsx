"use client";
import Link from "next/link";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/misc";
import { NativeSelect } from "@/components/ui/native-select";
import { loginAction, onboardingAction, registerAction, setPasswordAction, type AuthState } from "./actions";

const TIMEZONES = ["Asia/Karachi", "Asia/Dubai", "Asia/Riyadh", "Asia/Kolkata", "Europe/London", "America/New_York", "America/Los_Angeles", "Australia/Sydney", "UTC"];
const CURRENCIES = ["PKR", "AED", "SAR", "INR", "GBP", "USD", "EUR", "AUD"];

function Alert({ state }: { state: AuthState }) {
  if (state?.error) return <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</p>;
  if (state?.message) return <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.message}</p>;
  return null;
}

function SalonFields() {
  return (
    <>
      <Field label="Salon name" htmlFor="salon_name"><Input id="salon_name" name="salon_name" required placeholder="Beauty Parlour" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Time zone" htmlFor="timezone">
          <NativeSelect id="timezone" name="timezone" defaultValue="Asia/Karachi">{TIMEZONES.map((t) => <option key={t}>{t}</option>)}</NativeSelect>
        </Field>
        <Field label="Currency" htmlFor="currency">
          <NativeSelect id="currency" name="currency" defaultValue="PKR">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</NativeSelect>
        </Field>
      </div>
      <label className="flex items-start gap-2 text-sm text-muted-foreground">
        <input type="checkbox" name="starter_catalog" defaultChecked className="mt-0.5 accent-violet-600" />
        Start with a sample service menu (haircut, facial, makeup…) that I can edit
      </label>
    </>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <Alert state={state} />
      <Field label="Email" htmlFor="email"><Input id="email" name="email" type="email" autoComplete="email" required /></Field>
      <Field label="Password" htmlFor="password"><Input id="password" name="password" type="password" autoComplete="current-password" required /></Field>
      <Button type="submit" variant="gradient" disabled={pending}>{pending && <Loader2 className="animate-spin" />}Sign in</Button>
      <p className="text-center text-sm text-muted-foreground">New salon? <Link href="/register" className="font-medium text-primary">Create an account</Link></p>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerAction, undefined);
  return (
    <form action={action} className="grid gap-4">
      <Alert state={state} />
      <Field label="Your name" htmlFor="full_name"><Input id="full_name" name="full_name" required /></Field>
      <Field label="Email" htmlFor="email"><Input id="email" name="email" type="email" autoComplete="email" required /></Field>
      <Field label="Password" htmlFor="password" hint="At least 8 characters"><Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
      <SalonFields />
      <Button type="submit" variant="gradient" disabled={pending}>{pending && <Loader2 className="animate-spin" />}Create salon account</Button>
      <p className="text-center text-sm text-muted-foreground">Already registered? <Link href="/login" className="font-medium text-primary">Sign in</Link></p>
    </form>
  );
}

export function OnboardingForm({ fullName, salonName }: { fullName: string; salonName: string }) {
  const [state, action, pending] = useActionState(onboardingAction, undefined);
  return (
    <form action={action} className="grid gap-4">
      <Alert state={state} />
      <Field label="Your name" htmlFor="full_name"><Input id="full_name" name="full_name" defaultValue={fullName} required /></Field>
      <SalonFields />
      <Field label="Salon phone (optional)" htmlFor="phone"><Input id="phone" name="phone" /></Field>
      <Field label="Address (optional)" htmlFor="address"><Input id="address" name="address" /></Field>
      {salonName ? <p className="text-xs text-muted-foreground">Suggested name from sign-up: {salonName}</p> : null}
      <Button type="submit" variant="gradient" disabled={pending}>{pending && <Loader2 className="animate-spin" />}Finish setup</Button>
    </form>
  );
}

export function SetPasswordForm() {
  const [state, action, pending] = useActionState(setPasswordAction, undefined);
  return (
    <form action={action} className="grid gap-4">
      <Alert state={state} />
      <Field label="New password" htmlFor="password" hint="At least 8 characters"><Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
      <Field label="Confirm password" htmlFor="confirm"><Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required /></Field>
      <Button type="submit" variant="gradient" disabled={pending}>{pending && <Loader2 className="animate-spin" />}Save password</Button>
    </form>
  );
}
