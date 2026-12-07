import { getLanguagePack } from './aiCallingLanguages.js';

export interface ProviderReadiness {
  telephony: {
    provider: string;
    configured: boolean;
    phoneNumberMasked: string | null;
    mode: 'live_twilio' | 'sandbox_browser_voice';
    missingEnvVars: string[];
    capabilities: {
      inboundWebhook: boolean;
      outboundRestApi: boolean;
      realTimeSpeechGather: boolean;
      callTransferDial: boolean;
      callRecording: boolean;
      indianLanguages: string[];
    };
  };
  aiLlm: {
    provider: string;
    configured: boolean;
    mode: 'live_llm' | 'verified_kb_deterministic';
    missingEnvVars: string[];
  };
}

function isRealSecret(val?: string): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (trimmed.toLowerCase().includes('mock')) return false;
  return true;
}

export class TelephonyService {
  public static getProviderReadiness(): ProviderReadiness {
    const sid = process.env.TELEPHONY_ACCOUNT_SID;
    const token = process.env.TELEPHONY_AUTH_TOKEN;
    const fromPhone = process.env.TELEPHONY_PHONE_NUMBER;
    const llmProvider = process.env.AI_LLM_PROVIDER || 'gemini';
    const llmKey = process.env.AI_API_KEY;

    const missingTelephony: string[] = [];
    if (!isRealSecret(sid)) missingTelephony.push('TELEPHONY_ACCOUNT_SID');
    if (!isRealSecret(token)) missingTelephony.push('TELEPHONY_AUTH_TOKEN');
    if (!isRealSecret(fromPhone)) missingTelephony.push('TELEPHONY_PHONE_NUMBER');

    const missingLlm: string[] = [];
    if (!isRealSecret(llmKey)) missingLlm.push('AI_API_KEY');

    const telephonyConfigured = missingTelephony.length === 0;
    const llmConfigured = missingLlm.length === 0;

    return {
      telephony: {
        provider: process.env.TELEPHONY_PROVIDER || 'twilio',
        configured: telephonyConfigured,
        phoneNumberMasked: fromPhone && isRealSecret(fromPhone) ? `${fromPhone.slice(0, 4)}****${fromPhone.slice(-4)}` : null,
        mode: telephonyConfigured ? 'live_twilio' : 'sandbox_browser_voice',
        missingEnvVars: missingTelephony,
        capabilities: {
          inboundWebhook: true,
          outboundRestApi: telephonyConfigured,
          realTimeSpeechGather: true,
          callTransferDial: telephonyConfigured,
          callRecording: true,
          indianLanguages: ['en-IN', 'hi-IN', 'te-IN', 'ta-IN', 'kn-IN', 'ml-IN']
        }
      },
      aiLlm: {
        provider: llmProvider,
        configured: llmConfigured,
        mode: llmConfigured ? 'live_llm' : 'verified_kb_deterministic',
        missingEnvVars: missingLlm
      }
    };
  }

  public static escapeXml(text: string): string {
    return (text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  public static buildGatherTwiML(params: {
    sayText: string;
    languageCode: string;
    gatherActionUrl: string;
    recordCall?: boolean;
    recordingCallbackUrl?: string;
    hints?: string;
  }): string {
    const pack = getLanguagePack(params.languageCode);
    const say = this.escapeXml(params.sayText);
    const action = this.escapeXml(params.gatherActionUrl);
    const voice = this.escapeXml(pack.twilioVoice);
    const locale = this.escapeXml(pack.speechLocale);
    const hintsAttr = params.hints ? ` hints="${this.escapeXml(params.hints)}"` : '';
    const recordAttr = params.recordCall && params.recordingCallbackUrl
      ? ` record="record-from-answer-dual" recordingStatusCallback="${this.escapeXml(params.recordingCallbackUrl)}"`
      : '';

    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<Response>',
      `  <Gather input="speech" language="${locale}" speechTimeout="auto" action="${action}" method="POST"${hintsAttr}${recordAttr}>`,
      `    <Say voice="${voice}" language="${locale}">${say}</Say>`,
      '  </Gather>',
      `  <Say voice="${voice}" language="${locale}">${this.escapeXml(pack.askAnythingElse)}</Say>`,
      `  <Redirect method="POST">${action}</Redirect>`,
      '</Response>'
    ].join('\n');
  }

  public static buildTransferTwiML(params: {
    announcementText: string;
    employeePhone: string;
    languageCode: string;
    statusCallbackUrl: string;
    whisperUrl?: string;
    recordCall?: boolean;
  }): string {
    const pack = getLanguagePack(params.languageCode);
    const voice = this.escapeXml(pack.twilioVoice);
    const locale = this.escapeXml(pack.speechLocale);
    const recordAttr = params.recordCall ? ' record="record-from-answer"' : '';
    const whisperAttr = params.whisperUrl ? ` url="${this.escapeXml(params.whisperUrl)}"` : '';

    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<Response>',
      `  <Say voice="${voice}" language="${locale}">${this.escapeXml(params.announcementText)}</Say>`,
      `  <Dial timeout="20" action="${this.escapeXml(params.statusCallbackUrl)}" method="POST"${recordAttr}>`,
      `    <Number${whisperAttr}>${this.escapeXml(params.employeePhone)}</Number>`,
      '  </Dial>',
      '</Response>'
    ].join('\n');
  }

  public static buildSayAndHangupTwiML(sayText: string, languageCode: string): string {
    const pack = getLanguagePack(languageCode);
    const voice = this.escapeXml(pack.twilioVoice);
    const locale = this.escapeXml(pack.speechLocale);
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<Response>',
      `  <Say voice="${voice}" language="${locale}">${this.escapeXml(sayText)}</Say>`,
      '  <Hangup/>',
      '</Response>'
    ].join('\n');
  }

  public static async placeOutboundTwilioCall(params: {
    toPhone: string;
    webhookBaseUrl: string;
    sessionId: string;
    recordCall: boolean;
  }): Promise<{
    liveTriggered: boolean;
    providerCallSid?: string;
    reason?: string;
  }> {
    const readiness = this.getProviderReadiness();
    if (!readiness.telephony.configured) {
      return {
        liveTriggered: false,
        reason: `Twilio live PSTN credentials missing (${readiness.telephony.missingEnvVars.join(', ')}). Executed in interactive browser/CRM mode.`
      };
    }

    const sid = process.env.TELEPHONY_ACCOUNT_SID!;
    const token = process.env.TELEPHONY_AUTH_TOKEN!;
    const fromPhone = process.env.TELEPHONY_PHONE_NUMBER!;
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');

    const body = new URLSearchParams({
      To: params.toPhone,
      From: fromPhone,
      Url: `${params.webhookBaseUrl}/api/v1/calls/twilio/incoming?sessionId=${encodeURIComponent(params.sessionId)}&direction=outbound`,
      StatusCallback: `${params.webhookBaseUrl}/api/v1/calls/twilio/status?sessionId=${encodeURIComponent(params.sessionId)}`,
      StatusCallbackMethod: 'POST',
      Record: params.recordCall ? 'true' : 'false'
    });

    try {
      const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: body.toString()
      });

      const json: any = await response.json().catch(() => null);
      if (!response.ok) {
        return {
          liveTriggered: false,
          reason: json?.message || `Twilio HTTP ${response.status}`
        };
      }

      return {
        liveTriggered: true,
        providerCallSid: json?.sid
      };
    } catch (err: any) {
      return {
        liveTriggered: false,
        reason: err?.message || 'Twilio API unreachable'
      };
    }
  }
}
