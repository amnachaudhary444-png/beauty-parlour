/** Client-safe constants shared by the admin UI and the server-side agent. */
export const SUPPORTED_MODELS = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5 (most capable)" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 (fast, capable)" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (fastest, lowest cost)" },
] as const;

export const ALL_TOOLS = [
  { name: "check_availability", label: "Check Appointment Availability", description: "Real-time open slots for a service on a date (working hours, staff schedules, existing bookings and Google Calendar)." },
  { name: "get_services", label: "Get Salon Services", description: "Current service menu from the database." },
  { name: "get_service_prices", label: "Get Service Prices", description: "Price and duration for one or all services." },
  { name: "check_staff_availability", label: "Check Staff Availability", description: "Which staff work on a given date and their hours." },
  { name: "book_appointment", label: "Book Appointment", description: "Books after customer confirmation; syncs Google Calendar; sends confirmation." },
  { name: "reschedule_appointment", label: "Reschedule Appointment", description: "Moves a booking after verifying the customer's phone number." },
  { name: "cancel_appointment", label: "Cancel Appointment", description: "Cancels a booking after verifying the customer's phone number." },
  { name: "get_booking_history", label: "Get Customer Booking History", description: "Past and upcoming bookings for a phone number." },
] as const;
export type ToolName = (typeof ALL_TOOLS)[number]["name"];
