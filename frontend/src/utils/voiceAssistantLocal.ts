import { CallDetectedIntent, FollowUp, Service } from '../types';

export interface VoiceTurnAnalysis {
  answer: string;
  detectedIntent: CallDetectedIntent;
  keyPoints: string[];
  extractedRequirements: string[];
  matchedServices: Array<{
    id: string;
    name: string;
    categoryName: string;
    price: number;
    pricingType: string;
    duration: string;
  }>;
  serviceEnquired?: string;
  reminderSuggestion?: {
    scheduledDateTime: string;
    purpose: string;
    priority: 'urgent' | 'high' | 'medium' | 'low';
    type: 'call' | 'whatsapp' | 'meeting';
  };
  reminderScheduled?: string;
  recommendedAction: string;
  sentiment: 'positive' | 'neutral' | 'hesitant' | 'frustrated';
}

export function analyzeVoiceTurnLocally(params: {
  query: string;
  customerName: string;
  phone: string;
  services: Service[];
  followUps: FollowUp[];
}): VoiceTurnAnalysis {
  const rawQuery = params.query.trim();
  const q = rawQuery.toLowerCase();

  const setReminderKeywords = [
    'remind', 'reminder', 'remainder', 'remainders', 'reminders',
    'call me back', 'callback', 'follow up', 'follow-up', 'followup',
    'notify me', 'alert me', 'schedule a call', 'call tomorrow', 'call later'
  ];
  const checkReminderKeywords = [
    'check my reminder', 'my reminders', 'my remainders', 'upcoming booking',
    'my booking', 'my appointment', 'when is my', 'status of my', 'scheduled time'
  ];
  const timeReferenceRegex = /\b(today|tomorrow|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday|morning|afternoon|evening|\d{1,2}(:\d{2})?\s?(am|pm))\b/i;

  const wantsToSetReminder =
    setReminderKeywords.some(k => q.includes(k)) ||
    (/\b(book|schedule|reschedule|call)\b/i.test(q) && timeReferenceRegex.test(q));
  const wantsToCheckReminder = checkReminderKeywords.some(k => q.includes(k));

  const terms = q
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2 && !['is', 'the', 'for', 'and', 'with', 'how', 'much', 'what', 'can', 'you', 'please', 'tell', 'me', 'about', 'want', 'need', 'service', 'services', 'price', 'cost', 'rate', 'remind', 'reminder', 'remainder'].includes(w));

  const matched = params.services
    .map(s => {
      const hay = `${s.name} ${s.categoryName} ${s.description}`.toLowerCase();
      let score = 0;
      if (q.includes(s.name.toLowerCase())) score += 20;
      for (const term of terms) {
        if (s.name.toLowerCase().includes(term)) score += 6;
        else if (s.categoryName.toLowerCase().includes(term)) score += 3;
        else if (hay.includes(term)) score += 2;
      }
      return { service: s, score };
    })
    .filter(x => x.score >= 5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(x => x.service);

  const isServiceEnquiry =
    matched.length > 0 ||
    ['price', 'cost', 'charge', 'rate', 'how much', 'enquiry', 'inquiry', 'service', 'clean', 'ac', 'plumb', 'ro', 'sofa', 'fridge', 'chimney'].some(k => q.includes(k));

  let reminderSuggestion: VoiceTurnAnalysis['reminderSuggestion'];
  if (wantsToSetReminder) {
    const targetDate = new Date();
    if (q.includes('tomorrow')) targetDate.setDate(targetDate.getDate() + 1);
    else if (q.includes('next week')) targetDate.setDate(targetDate.getDate() + 7);
    else if (!q.includes('today')) targetDate.setDate(targetDate.getDate() + 1);

    let hour = 10;
    let minute = 0;
    const m = q.match(/\b(\d{1,2})(?::(\d{2}))?\s?(am|pm)\b/i);
    if (m) {
      hour = parseInt(m[1], 10);
      minute = m[2] ? parseInt(m[2], 10) : 0;
      if (m[3].toLowerCase() === 'pm' && hour < 12) hour += 12;
      if (m[3].toLowerCase() === 'am' && hour === 12) hour = 0;
    } else if (q.includes('evening')) {
      hour = 17;
      minute = 30;
    } else if (q.includes('afternoon')) {
      hour = 14;
    }

    const pad = (n: number) => String(n).padStart(2, '0');
    const scheduledDateTime = `${targetDate.getFullYear()}-${pad(targetDate.getMonth() + 1)}-${pad(targetDate.getDate())} ${pad(hour)}:${pad(minute)}`;
    reminderSuggestion = {
      scheduledDateTime,
      purpose: `${matched[0]?.name || 'Service Enquiry'} — Voice Reminder`,
      priority: q.includes('urgent') || q.includes('emergency') ? 'urgent' : 'high',
      type: q.includes('whatsapp') ? 'whatsapp' : 'call'
    };
  }

  let detectedIntent: CallDetectedIntent = 'general';
  if (isServiceEnquiry && (wantsToSetReminder || wantsToCheckReminder)) detectedIntent = 'mixed';
  else if (wantsToSetReminder) detectedIntent = 'reminder';
  else if (wantsToCheckReminder) detectedIntent = 'booking_status';
  else if (isServiceEnquiry) detectedIntent = 'service_enquiry';

  const answerParts: string[] = [];
  const keyPoints: string[] = [];
  const extractedRequirements: string[] = [];

  if (matched.length > 0) {
    const top = matched[0];
    const priceLabel = top.pricingType === 'starting_from' ? `starting from ₹${top.price}` : `₹${top.price}`;
    answerParts.push(`For ${top.name} (${top.categoryName}), our rate is ${priceLabel} with duration ${top.duration}.`);
    keyPoints.push(`Service Enquired: ${top.name} (${priceLabel}, ${top.duration})`);
    extractedRequirements.push(`${top.name} — ${priceLabel}`);
  } else if (isServiceEnquiry) {
    answerParts.push('We offer 10 Home Service categories including Home Cleaning (from ₹199), AC Services (from ₹299), Plumbing (from ₹300), Electrical, Refrigerator, Washing Machine, Water Purifier (RO), Kitchen Appliances, CCTV, and Inverter & Generator.');
    keyPoints.push('General Service Enquiry: Catalog & pricing overview provided');
  }

  if (reminderSuggestion) {
    answerParts.push(`I have set your reminder for ${reminderSuggestion.scheduledDateTime} (${reminderSuggestion.priority.toUpperCase()} priority). Saving this call will sync it directly to Follow-Ups and the Dashboard.`);
    keyPoints.push(`Reminder Captured: ${reminderSuggestion.scheduledDateTime} (${reminderSuggestion.priority})`);
    extractedRequirements.push(`Callback at ${reminderSuggestion.scheduledDateTime}`);
  }

  if (wantsToCheckReminder) {
    const existing = params.followUps.find(f => f.status === 'pending' && f.customerName.toLowerCase().includes(params.customerName.toLowerCase()));
    const statusMsg = existing
      ? `You have an upcoming reminder: ${existing.purpose} scheduled for ${existing.scheduledDateTime}.`
      : `No pending reminders found right now for ${params.customerName}. Would you like me to create one?`;
    answerParts.push(statusMsg);
    keyPoints.push(`Reminder Lookup: ${statusMsg}`);
  }

  keyPoints.push(`Customer Request: "${rawQuery.slice(0, 90)}"`);

  if (answerParts.length === 0) {
    answerParts.push(`I'm Aria, your HomeEase Guru voice assistant. Please let me know which service you are enquiring about or what reminder time you'd like me to save.`);
  }

  return {
    answer: answerParts.join(' '),
    detectedIntent,
    keyPoints,
    extractedRequirements,
    matchedServices: matched.map(s => ({
      id: s.id,
      name: s.name,
      categoryName: s.categoryName,
      price: s.price,
      pricingType: s.pricingType,
      duration: s.duration
    })),
    serviceEnquired: matched[0]?.name,
    reminderSuggestion,
    reminderScheduled: reminderSuggestion ? `${reminderSuggestion.scheduledDateTime} — ${reminderSuggestion.purpose}` : undefined,
    recommendedAction: reminderSuggestion
      ? `Follow up at ${reminderSuggestion.scheduledDateTime} regarding ${matched[0]?.name || 'customer inquiry'}.`
      : matched.length > 0
      ? `Send ${matched[0].name} quote (₹${matched[0].price}) and confirm slot.`
      : 'Review captured voice key points and assign follow-up.',
    sentiment: 'positive'
  };
}
