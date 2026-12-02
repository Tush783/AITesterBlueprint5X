import { Bookmark, Send, MessageCircleReply, Mic, PartyPopper, CircleX } from 'lucide-react';

export const STATUSES = [
  { id: 'wishlist', label: 'Wishlist', hint: "Saved — not applied yet", icon: Bookmark },
  { id: 'applied', label: 'Applied', hint: 'Application submitted', icon: Send },
  { id: 'followup', label: 'Follow-up', hint: 'Nudged a recruiter or referral', icon: MessageCircleReply },
  { id: 'interview', label: 'Interview', hint: 'In interview rounds', icon: Mic },
  { id: 'offer', label: 'Offer', hint: 'Offer on the table', icon: PartyPopper },
  { id: 'rejected', label: 'Rejected', hint: 'Closed — keep for the record', icon: CircleX },
];

export const STATUS_BY_ID = Object.fromEntries(STATUSES.map((s) => [s.id, s]));
export const statusColor = (id) => `var(--st-${id})`;

export const PRIORITIES = [
  { id: 'low', label: 'Low', rank: 1 },
  { id: 'medium', label: 'Medium', rank: 2 },
  { id: 'high', label: 'High', rank: 3 },
];
export const PRIORITY_BY_ID = Object.fromEntries(PRIORITIES.map((p) => [p.id, p]));

export const SORTS = [
  { id: 'newest', label: 'Newest applied' },
  { id: 'oldest', label: 'Oldest applied' },
  { id: 'priority', label: 'Priority' },
  { id: 'followup', label: 'Follow-up date' },
  { id: 'company', label: 'Company A–Z' },
];

/** Stages that count as "the company replied". */
export const RESPONSE_STAGES = new Set(['interview', 'offer']);

export const ROUNDS = [
  'Recruiter screen', 'Aptitude round', 'First round', 'Second round', 'Third round',
  'Technical round', 'Coding round', 'Managerial round', 'HR round', 'Assignment', 'Final round',
];
