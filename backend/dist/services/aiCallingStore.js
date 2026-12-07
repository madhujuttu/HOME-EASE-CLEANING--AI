import { HOME_SERVICES_CATALOG } from '../data/homeServicesCatalog.js';
import { MemoryStore } from '../data/memoryStore.js';
export function buildDefaultKnowledgeBase() {
    const catalogServices = [];
    for (const cat of HOME_SERVICES_CATALOG) {
        for (const s of cat.services) {
            catalogServices.push({
                id: s.id,
                name: s.name,
                category: cat.name,
                description: s.description,
                price: s.price,
                pricingCondition: s.pricingType === 'starting_from'
                    ? `Starting from ₹${s.price}. Final quote depends on property size and inspection.`
                    : s.pricingType === 'hourly'
                        ? `₹${s.price} per hour.`
                        : `Fixed base price ₹${s.price}. Inspection charge ₹${s.inspectionCharges || 150} (adjusted on booking).`,
                duration: s.duration,
                available: s.status === 'active'
            });
        }
    }
    return {
        key: 'default',
        companyName: 'HomeEase Guru',
        registeredPhone: process.env.TELEPHONY_PHONE_NUMBER || '+91 80 4568 9000',
        tagline: 'Enterprise Home Sanitization, Appliance Repair & Facility Care',
        address: 'Level 4, Prestige Tech Plaza, Outer Ring Road, Bengaluru 560103',
        contactEmail: 'care@homeeaseguru.com',
        website: 'https://homeeaseguru.com',
        businessTimings: 'Monday - Sunday, 8:00 AM - 8:00 PM IST',
        emergencyHours: '24/7 Emergency Plumbing, Electrical & AC Leak Response',
        policies: {
            cancellation: 'Free cancellation or rescheduling up to 4 hours before the scheduled slot. Within 4 hours, a ₹150 dispatch fee applies.',
            refund: 'Full refund within 5-7 business days for cancelled prepaid bookings or unresolved service warranty claims.',
            warranty: '30-day service assurance on appliance repairs (AC, Fridge, RO, Washing Machine) and 48-hour sanitization touch-up guarantee.',
            safetyAndChemicals: 'All cleaning crews use eco-certified, biodegradable, pet-safe & child-safe hospital-grade disinfectants.',
            paymentTerms: 'Pay via UPI, Credit/Debit Card, Net Banking, or Cash/UPI upon service completion.'
        },
        services: catalogServices,
        faqs: [
            {
                id: 'faq-1',
                question: 'Are your cleaning chemicals safe for pets and children?',
                answer: 'Yes. We exclusively use eco-certified, non-toxic, biodegradable botanical disinfectants that are completely safe for infants and pets.',
                category: 'Safety'
            },
            {
                id: 'faq-2',
                question: 'Do I need to provide cleaning equipment or ladders?',
                answer: 'No. Our certified crew arrives fully equipped with 140°C steam extractors, HEPA vacuums, single-disc scrubbers, and safety ladders.',
                category: 'Operations'
            },
            {
                id: 'faq-3',
                question: 'Is there a service warranty on AC and appliance repairs?',
                answer: 'Yes, all appliance repairs include a 30-day workmanship warranty. Inspection charges are waived or adjusted against the repair invoice.',
                category: 'Warranty'
            },
            {
                id: 'faq-4',
                question: 'Can I reschedule my appointment after booking?',
                answer: 'Yes, rescheduling is completely free up to 4 hours prior to your scheduled visit.',
                category: 'Policy'
            }
        ],
        departments: [
            {
                department: 'sales',
                description: 'New bookings, custom villa quotes, bulk/annual maintenance pricing & follow-ups',
                contactEmail: 'sales@homeeaseguru.com',
                escalationNote: 'Transfer pricing negotiations, bulk contracts, and custom quotes.'
            },
            {
                department: 'support',
                description: 'Active service issues, technician arrival ETA, quality complaints & technical repair support',
                contactEmail: 'support@homeeaseguru.com',
                escalationNote: 'Transfer urgent technician issues, leaks, or re-service warranty requests.'
            },
            {
                department: 'accounts',
                description: 'Invoices, GST receipts, refunds, pending payments & transaction queries',
                contactEmail: 'accounts@homeeaseguru.com',
                escalationNote: 'Transfer payment disputes, GST invoice updates, and refund status checks.'
            },
            {
                department: 'reception',
                description: 'General enquiries, office address, partnerships & general call routing',
                contactEmail: 'care@homeeaseguru.com',
                escalationNote: 'Default destination for general enquiries or explicit operator requests.'
            }
        ],
        updatedAt: new Date().toISOString()
    };
}
export function buildDefaultRouting() {
    const deptCycle = ['sales', 'support', 'accounts', 'reception'];
    return MemoryStore.employees.map((e, idx) => ({
        employeeId: e.id,
        employeeName: e.name,
        department: e.role.toLowerCase().includes('operations')
            ? 'support'
            : deptCycle[idx % deptCycle.length],
        phoneNumber: e.phone || '+91 98450 00000',
        extension: String(101 + idx),
        availability: e.status === 'active' ? 'available' : e.status === 'on_call' ? 'on_call' : 'offline',
        languages: idx === 0 ? ['en', 'hi', 'te'] : idx === 1 ? ['en', 'hi'] : idx === 2 ? ['en', 'ta', 'kn'] : ['en', 'hi', 'ml'],
        priority: idx + 1,
        acceptTransfers: true
    }));
}
export class AICallingMemoryStore {
    static knowledgeBase = buildDefaultKnowledgeBase();
    static config = {
        key: 'default',
        agentName: 'Aria',
        voicePersona: 'Aria (Empathetic & Polished Concierge)',
        defaultLanguage: 'en',
        supportedLanguages: ['en', 'hi', 'te', 'ta', 'kn', 'ml'],
        aiDisclosureEnabled: true,
        aiDisclosureText: 'Hello, I am Aria, an automated AI voice assistant calling for HomeEase Guru.',
        recordingEnabled: true,
        recordingDisclosureText: 'This call may be recorded for quality and training purposes.',
        confidenceThreshold: 75,
        fallbackBehavior: 'transfer',
        permittedCallingStartHour: 9,
        permittedCallingEndHour: 21,
        respectOptOuts: true,
        timezone: 'Asia/Kolkata',
        speechRate: 1.0
    };
    static routing = buildDefaultRouting();
    static scheduledCalls = [
        {
            id: 'sched-101',
            scheduleRef: 'SCH-101',
            dedupeKey: '9921_2026-12-08_10:00_appointment_reminder',
            customerName: 'Sophia Montgomery',
            phone: '+1 (555) 014-9921',
            purpose: 'appointment_reminder',
            callMode: 'interactive_ai',
            scheduledDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
            scheduledTime: '10:30',
            language: 'en',
            aiInstructions: 'Confirm readiness for upcoming Ultra Deep Villa Sanitization visit and check parking pass.',
            maxRetries: 2,
            retryCount: 0,
            retryDelayMinutes: 30,
            status: 'scheduled',
            createdBy: 'Alexander Sterling',
            createdAt: new Date().toISOString()
        }
    ];
    static campaigns = [
        {
            id: 'camp-101',
            campaignRef: 'CMP-101',
            name: 'Festive Season Care Greeting & Check-in',
            purpose: 'festival_greeting',
            callMode: 'interactive_ai',
            scheduledDate: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
            scheduledTime: '11:00',
            language: 'hi',
            aiInstructions: 'Deliver warm festive wishes in customer preferred language and answer any service enquiries from Knowledge Base.',
            maxRetries: 2,
            retryDelayMinutes: 45,
            status: 'scheduled',
            recipients: [
                { name: 'Sophia Montgomery', phone: '+1 (555) 014-9921', status: 'pending' },
                { name: 'Rohan Kapoor', phone: '+1 (555) 881-2299', status: 'pending' }
            ],
            createdBy: 'Alexander Sterling',
            createdAt: new Date().toISOString()
        }
    ];
    static optOuts = [];
}
