// Row types mirroring supabase/migrations. Kept hand-written so the project
// builds without a live database; regenerate with `supabase gen types` if preferred.

export type Role = "owner" | "admin" | "staff";
export type AppointmentStatus = "pending" | "confirmed" | "completed" | "cancelled" | "no_show";
export type BookingSource = "chat" | "voice" | "phone" | "admin";
export type Channel = "chat" | "voice" | "phone";
export type ConversationStatus = "active" | "completed" | "abandoned" | "failed";
export type BookingOutcome = "none" | "booked" | "rescheduled" | "cancelled" | "failed";

export interface DayHours {
  open: string; // "HH:MM"
  close: string;
  closed: boolean;
}
export type BusinessHours = Record<string, DayHours>; // "0".."6", 0 = Sunday

export interface Salon {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  currency: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  created_at: string;
}

export interface SalonSettings {
  salon_id: string;
  business_hours: BusinessHours;
  slot_interval_minutes: number;
  buffer_minutes: number;
  min_notice_minutes: number;
  max_advance_days: number;
  cancellation_policy: string;
  require_calendar_sync: boolean;
  calendar_events_block_all_staff: boolean;
  email_notifications_enabled: boolean;
  reminder_hours_before: number;
  twilio_phone_number: string | null;
  default_phone_assistant_id: string | null;
  call_recording_enabled: boolean;
  call_consent_message: string;
}

export interface Profile {
  id: string;
  salon_id: string | null;
  full_name: string | null;
  role: Role;
}

export interface Assistant {
  id: string;
  salon_id: string;
  name: string;
  role: string;
  personality: string;
  communication_style: string;
  language: "en" | "ur" | "en-ur";
  welcome_message: string;
  system_instructions: string;
  business_description: string;
  is_active: boolean;
  chat_enabled: boolean;
  voice_enabled: boolean;
  phone_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface DataFieldConfig {
  enabled: boolean;
  required: boolean;
}
export type DataFieldKey =
  | "full_name"
  | "phone"
  | "email"
  | "service"
  | "preferred_date"
  | "preferred_time";

export interface AssistantConfiguration {
  assistant_id: string;
  salon_id: string;
  ai_provider: "anthropic";
  ai_model: string;
  effort: "low" | "medium" | "high";
  voice_provider: "browser" | "elevenlabs";
  voice_id: string | null;
  stt_provider: "browser" | "deepgram" | "twilio";
  tts_provider: "browser" | "elevenlabs" | "twilio";
  speaking_speed: number;
  voice_language: string;
  enabled_tools: string[];
  data_fields: Record<DataFieldKey, DataFieldConfig>;
}

export interface Customer {
  id: string;
  salon_id: string;
  full_name: string;
  phone: string;
  phone_normalized: string;
  email: string | null;
  notes: string | null;
  created_at: string;
}

export interface Service {
  id: string;
  salon_id: string;
  name: string;
  description: string | null;
  category: string | null;
  price: number;
  duration_minutes: number;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Staff {
  id: string;
  salon_id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  role_title: string | null;
  bio: string | null;
  avatar_url: string | null;
  color: string;
  is_active: boolean;
}

export interface StaffAvailability {
  id: string;
  staff_id: string;
  salon_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
}

export interface StaffTimeOff {
  id: string;
  staff_id: string;
  starts_at: string;
  ends_at: string;
  reason: string | null;
}

export interface Appointment {
  id: string;
  salon_id: string;
  booking_ref: string;
  customer_id: string;
  service_id: string;
  staff_id: string;
  starts_at: string;
  ends_at: string;
  duration_minutes: number;
  price: number;
  status: AppointmentStatus;
  source: BookingSource;
  google_event_id: string | null;
  google_calendar_id: string | null;
  conversation_id: string | null;
  notes: string | null;
  cancelled_reason: string | null;
  created_at: string;
}

export interface AppointmentWithRelations extends Appointment {
  customer: Pick<Customer, "id" | "full_name" | "phone" | "email"> | null;
  service: Pick<Service, "id" | "name"> | null;
  staff: Pick<Staff, "id" | "full_name" | "color"> | null;
}

export interface Conversation {
  id: string;
  salon_id: string;
  assistant_id: string | null;
  customer_id: string | null;
  channel: Channel;
  status: ConversationStatus;
  booking_status: BookingOutcome;
  is_test: boolean;
  dry_run: boolean;
  started_at: string;
  last_message_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  satisfaction_rating: number | null;
  customer_name: string | null;
  customer_phone: string | null;
  appointment_id: string | null;
  llm_state: unknown[];
  metadata: Record<string, unknown>;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "tool" | "system";
  content: string;
  tool_name: string | null;
  tool_input: unknown;
  tool_output: unknown;
  created_at: string;
}

export type KnowledgeCategory =
  | "salon_info"
  | "business_hours"
  | "address"
  | "contact"
  | "services"
  | "pricing"
  | "staff"
  | "policy"
  | "faq"
  | "other";

export interface KnowledgeEntry {
  id: string;
  salon_id: string;
  category: KnowledgeCategory;
  title: string;
  content: string;
  is_active: boolean;
  sort_order: number;
}

export interface VoiceCall {
  id: string;
  salon_id: string;
  assistant_id: string | null;
  conversation_id: string | null;
  call_sid: string;
  from_number: string | null;
  to_number: string | null;
  direction: "inbound" | "outbound";
  status: string;
  transport: "media_stream" | "gather";
  answered_at: string | null;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  booking_result: BookingOutcome;
  recording_url: string | null;
}

export interface NotificationRow {
  id: string;
  appointment_id: string | null;
  channel: "email" | "sms" | "whatsapp";
  type: "confirmation" | "reminder" | "reschedule" | "cancellation";
  recipient: string | null;
  status: "pending" | "sent" | "failed" | "skipped";
  provider: string | null;
  error: string | null;
  sent_at: string | null;
  created_at: string;
}
