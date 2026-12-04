// GET /api/status → which connections have their keys set.
import { send, checkPassword, calendarConfigured, vapiConfigured } from './_lib.js';

export default function handler(req, res) {
  if (!checkPassword(req, res)) return;
  send(res, 200, { calendar: calendarConfigured(), vapi: vapiConfigured() });
}
