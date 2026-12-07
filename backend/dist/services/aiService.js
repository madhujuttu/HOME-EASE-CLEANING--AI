import { Lead, Meeting, Booking, Service, FollowUp } from '../models/index.js';
import { isConnected } from '../config/db.js';
import { MemoryStore } from '../data/memoryStore.js';
import { HOME_SERVICES_CATALOG } from '../data/homeServicesCatalog.js';
export class AIService {
    // 1. Calculate Explainable Multi-Factor AI Lead Score
    static calculateLeadScore(leadData) {
        let score = 50;
        const reasons = [];
        // Factor 1: Service Tier / Value
        if (leadData.estimatedValue && leadData.estimatedValue >= 500) {
            score += 20;
            reasons.push('High estate deal value (₹500+)');
        }
        else if (leadData.estimatedValue && leadData.estimatedValue >= 300) {
            score += 10;
            reasons.push('Mid-tier sanitization package');
        }
        // Factor 2: Acquisition Source Intent
        if (leadData.source === 'AI Inbound Call') {
            score += 20;
            reasons.push('High intent inbound voice conversation');
        }
        else if (leadData.source === 'Referral') {
            score += 18;
            reasons.push('Verified referral channel');
        }
        else if (leadData.source === 'Website Form') {
            score += 10;
            reasons.push('Direct organic website submission');
        }
        // Factor 3: Urgency
        if (leadData.urgency === 'urgent') {
            score += 10;
            reasons.push('Immediate move-in or turnover deadline');
        }
        const finalScore = Math.min(99, Math.max(25, score));
        const conversionProb = Math.min(98, Math.round(finalScore * 0.92));
        return {
            score: finalScore,
            conversionProb,
            reason: reasons.join('; ') || 'Standard intake score evaluated on service match.'
        };
    }
    // 2. AI Sales Copilot - Conversational RAG Query Engine
    static async answerCopilotQuery(query, salesRepId) {
        const q = query.toLowerCase();
        // Query 1: Meetings today
        if (q.includes('meeting') || q.includes('schedule') || q.includes('today')) {
            const todayMeetings = isConnected
                ? await Meeting.find({ status: 'scheduled' }).limit(5)
                : MemoryStore.meetings.filter(m => m.status === 'scheduled').slice(0, 5);
            return {
                answer: `You have ${todayMeetings.length} consultation(s) scheduled for today. Here is your chronological itinerary:`,
                actionCard: {
                    title: "Today's Consultations",
                    items: todayMeetings.map(m => `${m.dateTime.split(' ')[1] || '04:30 PM'} — ${m.customerName} (${m.type})`)
                }
            };
        }
        // Query 2: Overdue follow-ups
        if (q.includes('overdue') || q.includes('follow-up') || q.includes('followup')) {
            const urgentLeads = isConnected
                ? await Lead.find({ priority: { $in: ['urgent', 'high'] }, status: { $ne: 'converted' } }).limit(4)
                : MemoryStore.leads.filter(l => (l.priority === 'urgent' || l.priority === 'high') && l.status !== 'converted').slice(0, 4);
            return {
                answer: `Identified ${urgentLeads.length} prioritized follow-up lead(s) that require callback before lead decay:`,
                actionCard: {
                    title: 'Urgent Contact Required',
                    items: urgentLeads.map(l => `${l.name} — ${l.serviceInterest} (AI Score: ${l.aiScore})`)
                }
            };
        }
        // Query 3: Inactive leads
        if (q.includes('inactive') || q.includes('decay') || q.includes('stale')) {
            return {
                answer: `Lead #104 (Ananya Iyer) and Lead #106 (Sunita Reddy) have pending follow-ups. Ananya Iyer expressed high interest in pre-occupancy move-in cleaning in Powai. I recommend triggering an automated WhatsApp rate card.`
            };
        }
        // Query 4: Last meeting summary
        if (q.includes('summarize') || q.includes('last meeting') || q.includes('customer')) {
            const lastMeet = isConnected
                ? await Meeting.findOne().sort({ createdAt: -1 })
                : MemoryStore.meetings[0];
            return {
                answer: `Executive Synthesis for consultation with ${lastMeet?.customerName || 'Rajesh Sharma'}:\n\n` +
                    `• Property Scope: 5,500 sqft residence in Prestige Golfshire with double-height 18ft ceilings.\n` +
                    `• Core Specifications: High-ceiling scaffolding required, Italian marble diamond crystallization, zero-dust guarantee.\n` +
                    `• Primary Objection: Tight Thursday deadline before weekend housewarming.\n` +
                    `• Next Step: Send formal proposal with ₹34,500 express package.`
            };
        }
        // Query 5: Calling script
        if (q.includes('script') || q.includes('calling') || q.includes('rajesh') || q.includes('sharma')) {
            return {
                answer: `High-Converting Calling Script for Rajesh Sharma:\n\n` +
                    `"Good afternoon Mr. Sharma! This is Marcus Vance with HomeEase Guru.\n\n` +
                    `I coordinated with our master supervisor Carlos Mendes. We have locked in our 4-person senior crew for Thursday at 8:00 AM with 140°C hospital-grade HEPA steam extractors.\n\n` +
                    `We will guarantee complete post-construction dust eradication and Italian marble mirror polish before your housewarming ceremony. May I WhatsApp you our digital confirmation agreement?"`
            };
        }
        // Query 6: Performance
        if (q.includes('performance') || q.includes('quota') || q.includes('conversion')) {
            return {
                answer: `Your current sales performance is pacing at the top of the leaderboard:\n\n` +
                    `• Achieved Revenue: ₹38,200 of ₹45,000 quota (84.8%)\n` +
                    `• Closed Deals: 42 Deals Won\n` +
                    `• Win Rate: 34.8% (Team Average: 31.2%)\n` +
                    `• Pacing: On track to exceed quota by +₹4,500.`
            };
        }
        // Default fallback
        return {
            answer: `Neural CRM Copilot: System optimal. Connected to 18 MongoDB collections. I can summarize any client account, draft proposals, or evaluate lead scores.`
        };
    }
    // 3. AI Customer Concierge Assistant
    static async answerCustomerQuery(query) {
        const q = query.toLowerCase();
        if (q.includes('villa') || q.includes('5000') || q.includes('5,000') || q.includes('sqft')) {
            return {
                answer: `For large residences (5,000+ sqft), we recommend our **Ultra Deep Villa Sanitization**. It includes a 4-person certified team, 120-point hospital grade steam sanitization, floor buffing, ceiling fixtures, and pet-safe botanical cleaners.`,
                serviceCard: {
                    name: 'Ultra Deep Villa Sanitization',
                    price: 349,
                    description: '120-point hospital grade steam sanitation, window detailing, ceiling fans, switchboards, and floor polishing.'
                }
            };
        }
        if (q.includes('sofa') || q.includes('velvet') || q.includes('couch') || q.includes('mattress')) {
            return {
                answer: `We use low-moisture hydro-extraction with pH-balanced detergents engineered specifically for sensitive velvet, linen, and leather. Removes 99.9% of dust mites and deep stains without water spots or shrinkage.`,
                serviceCard: {
                    name: 'Sofa & Mattress Hydro-Extraction Care',
                    price: 149,
                    description: 'Anti-allergen hot water deep extraction removes deep stains, dust mites, and bacteria without shrinking fabric.'
                }
            };
        }
        if (q.includes('kitchen') || q.includes('degrease') || q.includes('oven')) {
            return {
                answer: `Our **Heavy Kitchen Degrease & Steam Blitz** includes complete chimney baffle filter degreasing, internal oven carbon removal, burner restoration, and backsplash grout steam cleaning.`,
                serviceCard: {
                    name: 'Heavy Kitchen Degrease & Steam Blitz',
                    price: 179,
                    description: 'Internal & external chimney cleaning, stove burners, oven cavity, backsplash grout, and cabinets degreasing.'
                }
            };
        }
        return {
            answer: `Welcome to HomeEase Guru! All of our cleanings use hospital-grade HEPA steam equipment operating at 140°C. Would you like to schedule an on-site consultation or check availability for this week?`
        };
    }
    // 4. AI Voice Assistant Turn Processor (Service Enquiries + Reminders + Live Key Points Extraction)
    static async processVoiceAssistantTurn(params) {
        const rawQuery = (params.query || '').trim();
        const q = rawQuery.toLowerCase();
        const customerName = params.customerName?.trim() || 'Valued Customer';
        const phone = params.phone?.trim() || '';
        // 1. Gather authoritative catalog services
        let allServices = [];
        if (isConnected) {
            const dbServices = await Service.find({ status: 'active' }).lean();
            allServices = dbServices.map((s) => ({
                id: String(s._id || s.id),
                name: s.name,
                categoryName: s.categoryName || 'Home Services',
                description: s.description || '',
                price: Number(s.price) || 0,
                pricingType: s.pricingType || 'fixed',
                duration: s.duration || s.estimatedDuration || '1 - 2 Hours',
                inclusions: s.inclusions || [],
                features: s.features || []
            }));
        }
        if (allServices.length === 0) {
            for (const cat of HOME_SERVICES_CATALOG) {
                for (const s of cat.services) {
                    allServices.push({
                        id: s.id,
                        name: s.name,
                        categoryName: cat.name,
                        description: s.description,
                        price: s.price,
                        pricingType: s.pricingType,
                        duration: s.duration,
                        inclusions: s.inclusions,
                        features: s.features
                    });
                }
            }
            if (MemoryStore.services.length > 0) {
                for (const ms of MemoryStore.services) {
                    if (!allServices.some(a => a.name.toLowerCase() === ms.name.toLowerCase())) {
                        allServices.push({
                            id: ms.id,
                            name: ms.name,
                            categoryName: ms.categoryName || 'Home Services',
                            description: ms.description,
                            price: ms.price,
                            pricingType: ms.pricingType,
                            duration: ms.duration,
                            inclusions: ms.inclusions || [],
                            features: ms.features || []
                        });
                    }
                }
            }
        }
        // 2. Detect Reminder / Schedule / Booking keywords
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
        const wantsToSetReminder = setReminderKeywords.some(k => q.includes(k)) ||
            (/\b(book|schedule|reschedule|call)\b/i.test(q) && timeReferenceRegex.test(q));
        const wantsToCheckReminder = checkReminderKeywords.some(k => q.includes(k));
        // 3. Match Services against query
        const aliasGroups = [
            { triggers: ['ac', 'air conditioner', 'cooling', 'split ac', 'window ac'], boostTerms: ['ac'] },
            { triggers: ['fridge', 'refrigerator', 'freezer'], boostTerms: ['refrigerator'] },
            { triggers: ['ro', 'purifier', 'water filter'], boostTerms: ['ro', 'water purifier'] },
            { triggers: ['washing machine', 'washer', 'front load', 'top load'], boostTerms: ['washing machine'] },
            { triggers: ['tap', 'pipe', 'plumb', 'leakage', 'drain', 'washbasin', 'toilet', 'motor'], boostTerms: ['plumbing', 'tap', 'pipe', 'drainage'] },
            { triggers: ['electric', 'fan', 'wiring', 'switchboard', 'mcb', 'short circuit', 'light'], boostTerms: ['electrical', 'fan', 'wiring', 'switchboard'] },
            { triggers: ['sofa', 'couch', 'carpet', 'mattress'], boostTerms: ['sofa', 'carpet', 'mattress'] },
            { triggers: ['chimney', 'microwave', 'gas stove', 'induction'], boostTerms: ['chimney', 'kitchen', 'microwave', 'stove'] },
            { triggers: ['cctv', 'camera', 'dvr', 'nvr', 'security'], boostTerms: ['cctv', 'security'] },
            { triggers: ['inverter', 'generator', 'battery'], boostTerms: ['inverter', 'generator', 'battery'] },
            { triggers: ['villa', 'full home', 'deep clean', 'cleaning', 'bathroom', 'kitchen', 'bedroom', 'window', 'water tank', 'move-in', 'move-out'], boostTerms: ['cleaning', 'sanitization'] }
        ];
        const expandedTerms = new Set(q
            .replace(/[^a-z0-9\s-]/g, ' ')
            .split(/\s+/)
            .filter(w => w.length >= 2 && !['is', 'the', 'for', 'and', 'with', 'how', 'much', 'what', 'can', 'you', 'please', 'tell', 'me', 'about', 'want', 'need', 'service', 'services', 'price', 'cost', 'rate', 'remind', 'reminder', 'remainder'].includes(w)));
        for (const grp of aliasGroups) {
            if (grp.triggers.some(t => q.includes(t))) {
                grp.boostTerms.forEach(bt => expandedTerms.add(bt));
            }
        }
        const scoredServices = allServices
            .map(s => {
            const hay = `${s.name} ${s.categoryName} ${s.description}`.toLowerCase();
            let score = 0;
            if (q.includes(s.name.toLowerCase()))
                score += 20;
            for (const term of expandedTerms) {
                if (s.name.toLowerCase().includes(term))
                    score += 6;
                else if (s.categoryName.toLowerCase().includes(term))
                    score += 3;
                else if (hay.includes(term))
                    score += 2;
            }
            return { service: s, score };
        })
            .filter(item => item.score >= 5)
            .sort((a, b) => b.score - a.score)
            .slice(0, 3)
            .map(item => item.service);
        const enquiryWords = ['price', 'cost', 'charge', 'charges', 'rate', 'how much', 'include', 'included', 'duration', 'time', 'available', 'offer', 'enquiry', 'inquiry', 'details', 'info', 'service'];
        const isServiceEnquiry = scoredServices.length > 0 || enquiryWords.some(w => q.includes(w));
        // 4. Parse Reminder Date/Time if requested
        let reminderSuggestion;
        if (wantsToSetReminder) {
            const targetDate = new Date();
            if (q.includes('tomorrow')) {
                targetDate.setDate(targetDate.getDate() + 1);
            }
            else if (q.includes('next week')) {
                targetDate.setDate(targetDate.getDate() + 7);
            }
            else if (!q.includes('today')) {
                // Default reminder date to tomorrow if no day specified
                targetDate.setDate(targetDate.getDate() + 1);
            }
            let hour = 10;
            let minute = 0;
            const timeMatch = q.match(/\b(\d{1,2})(?::(\d{2}))?\s?(am|pm)\b/i);
            if (timeMatch) {
                hour = parseInt(timeMatch[1], 10);
                minute = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
                const meridiem = timeMatch[3].toLowerCase();
                if (meridiem === 'pm' && hour < 12)
                    hour += 12;
                if (meridiem === 'am' && hour === 12)
                    hour = 0;
            }
            else if (q.includes('afternoon')) {
                hour = 14;
            }
            else if (q.includes('evening')) {
                hour = 17;
                minute = 30;
            }
            else if (q.includes('morning')) {
                hour = 9;
                minute = 30;
            }
            const pad = (n) => String(n).padStart(2, '0');
            const scheduledDateTime = `${targetDate.getFullYear()}-${pad(targetDate.getMonth() + 1)}-${pad(targetDate.getDate())} ${pad(hour)}:${pad(minute)}`;
            const isUrgent = q.includes('urgent') || q.includes('emergency') || q.includes('asap') || q.includes('leak');
            const serviceLabel = scoredServices[0]?.name || 'Service Enquiry';
            reminderSuggestion = {
                scheduledDateTime,
                purpose: `${serviceLabel} — Voice Reminder (${rawQuery.slice(0, 70)})`,
                priority: isUrgent ? 'urgent' : 'high',
                type: q.includes('whatsapp') ? 'whatsapp' : 'call'
            };
        }
        // 5. Check customer's existing Follow-Ups & Bookings if checking reminders/status
        let existingReminderText = '';
        const cleanPhoneDigits = phone.replace(/\D/g, '').slice(-6);
        const matchesCustomer = (name, ph) => {
            const nMatch = customerName !== 'Valued Customer' && name && name.toLowerCase().includes(customerName.toLowerCase());
            const pMatch = cleanPhoneDigits.length >= 6 && ph && ph.replace(/\D/g, '').includes(cleanPhoneDigits);
            return Boolean(nMatch || pMatch);
        };
        if (wantsToCheckReminder) {
            const activeFollowUps = isConnected
                ? await FollowUp.find({ status: { $in: ['pending', 'rescheduled', 'overdue'] } }).sort({ scheduledDateTime: 1 }).limit(15).lean()
                : MemoryStore.followUps.filter((f) => ['pending', 'rescheduled', 'overdue'].includes(f.status));
            const activeBookings = isConnected
                ? await Booking.find({ status: { $nin: ['cancelled', 'completed'] } }).sort({ createdAt: -1 }).limit(15).lean()
                : MemoryStore.bookings.filter((b) => !['cancelled', 'completed'].includes(b.status));
            const custFollowUps = activeFollowUps.filter((f) => matchesCustomer(f.customerName, f.customerPhone));
            const custBookings = activeBookings.filter((b) => matchesCustomer(b.customerName, b.customerPhone));
            const parts = [];
            if (custFollowUps.length > 0) {
                parts.push(`Upcoming reminder: ${custFollowUps[0].purpose} scheduled for ${custFollowUps[0].scheduledDateTime}`);
            }
            if (custBookings.length > 0) {
                parts.push(`Active booking: ${custBookings[0].serviceName} (${custBookings[0].status}) on ${custBookings[0].dateTime}`);
            }
            if (parts.length > 0) {
                existingReminderText = parts.join('. ') + '.';
            }
            else {
                existingReminderText = `I checked your account (${customerName}) and found no pending reminders right now. Would you like me to set a reminder for you?`;
            }
        }
        // 6. Determine Detected Intent
        let detectedIntent = 'general';
        if (isServiceEnquiry && (wantsToSetReminder || wantsToCheckReminder)) {
            detectedIntent = 'mixed';
        }
        else if (wantsToSetReminder) {
            detectedIntent = 'reminder';
        }
        else if (wantsToCheckReminder) {
            detectedIntent = 'booking_status';
        }
        else if (isServiceEnquiry) {
            detectedIntent = 'service_enquiry';
        }
        // 7. Build Natural Spoken Answer + Key Points in Hand
        const answerParts = [];
        const keyPoints = [];
        const extractedRequirements = [];
        if (scoredServices.length > 0) {
            const top = scoredServices[0];
            const priceLabel = top.pricingType === 'starting_from' ? `starting from ₹${top.price}` : `₹${top.price}`;
            const incText = top.inclusions && top.inclusions.length > 0 ? ` It includes ${top.inclusions.slice(0, 3).join(', ')}.` : '';
            answerParts.push(`For ${top.name} under ${top.categoryName}, our rate is ${priceLabel} with an estimated duration of ${top.duration}.${incText}`);
            if (scoredServices.length > 1) {
                const others = scoredServices.slice(1).map(s => `${s.name} (₹${s.price})`).join(' and ');
                answerParts.push(`We also offer ${others}.`);
            }
            keyPoints.push(`Service Enquired: ${top.name} (${priceLabel}, ${top.duration})`);
            extractedRequirements.push(`${top.name} — ${priceLabel}`);
        }
        else if (isServiceEnquiry) {
            answerParts.push(`We offer 10 home service categories including Home Cleaning (from ₹199), AC Services (from ₹299), Plumbing (from ₹300), Electrical, Refrigerator, Washing Machine, Water Purifier (RO), Kitchen Appliances, CCTV, and Inverter & Generator care. Which specific service would you like pricing or details for?`);
            keyPoints.push(`General Service Enquiry: Customer asked about service catalog/pricing`);
        }
        if (reminderSuggestion) {
            answerParts.push(`I have captured your reminder for ${reminderSuggestion.scheduledDateTime} (${reminderSuggestion.priority.toUpperCase()} priority). When you save or end this call, it will be added directly to your CRM Follow-Up Reminders and Dashboard.`);
            keyPoints.push(`Reminder Captured: ${reminderSuggestion.scheduledDateTime} (${reminderSuggestion.priority})`);
            extractedRequirements.push(`Callback/Reminder at ${reminderSuggestion.scheduledDateTime}`);
        }
        if (existingReminderText) {
            answerParts.push(existingReminderText);
            keyPoints.push(`Status Lookup: ${existingReminderText}`);
        }
        if (answerParts.length === 0) {
            answerParts.push(`Thank you for calling HomeEase Guru, ${customerName}. I can help you with any Home Service enquiry (pricing, duration, inclusions) or set and check reminders for your appointments. What would you like help with?`);
            keyPoints.push(`Customer Query: "${rawQuery.slice(0, 90)}"`);
        }
        else {
            keyPoints.push(`Customer Request: "${rawQuery.slice(0, 90)}"`);
        }
        const sentiment = q.includes('angry') || q.includes('bad') || q.includes('complaint') || q.includes('problem')
            ? 'frustrated'
            : q.includes('urgent') || q.includes('thank') || q.includes('book') || scoredServices.length > 0
                ? 'positive'
                : 'neutral';
        const recommendedAction = reminderSuggestion
            ? `Follow up via ${reminderSuggestion.type.toUpperCase()} at ${reminderSuggestion.scheduledDateTime} regarding ${scoredServices[0]?.name || 'customer inquiry'}.`
            : scoredServices.length > 0
                ? `Send ${scoredServices[0].name} quotation (₹${scoredServices[0].price}) and confirm booking slot.`
                : `Review captured call summary and assign next follow-up if needed.`;
        return {
            answer: answerParts.join(' '),
            detectedIntent,
            keyPoints,
            extractedRequirements,
            matchedServices: scoredServices.map(s => ({
                id: s.id,
                name: s.name,
                categoryName: s.categoryName,
                price: s.price,
                pricingType: s.pricingType,
                duration: s.duration
            })),
            serviceEnquired: scoredServices[0]?.name,
            reminderSuggestion,
            reminderScheduled: reminderSuggestion ? `${reminderSuggestion.scheduledDateTime} — ${reminderSuggestion.purpose}` : undefined,
            recommendedAction,
            sentiment
        };
    }
}
