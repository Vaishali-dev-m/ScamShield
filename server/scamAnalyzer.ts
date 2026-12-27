import { GoogleGenAI } from '@google/genai';
import type { RiskLevel, ScamIndicator } from './store.ts';
import type { ScanChannel } from './validation.ts';

const DIGITAL_ARREST_KEYWORDS: Array<{ term: string; category: string }> = [
  { term: 'digital arrest', category: 'Coercion' },
  { term: 'skype', category: 'Video Interrogation' },
  { term: 'zoom', category: 'Video Interrogation' },
  { term: 'whatsapp video', category: 'Video Interrogation' },
  { term: 'stay on call', category: 'Isolation Tactic' },
  { term: 'do not tell anyone', category: 'Isolation Tactic' },
  { term: 'dont tell anyone', category: 'Isolation Tactic' },
  { term: 'keep confidential', category: 'Isolation Tactic' },
  { term: 'cbi', category: 'Authority Impersonation' },
  { term: 'narcotics', category: 'Authority Impersonation' },
  { term: 'ncb', category: 'Authority Impersonation' },
  { term: 'customs', category: 'Authority Impersonation' },
  { term: 'enforcement directorate', category: 'Authority Impersonation' },
  { term: 'crime branch', category: 'Authority Impersonation' },
  { term: 'supreme court', category: 'Authority Impersonation' },
  { term: 'rbi', category: 'Authority Impersonation' },
  { term: 'arrest warrant', category: 'Legal Threat' },
  { term: 'non-bailable', category: 'Legal Threat' },
  { term: 'money laundering', category: 'Legal Threat' },
  { term: 'drugs', category: 'Contraband Bait' },
  { term: 'mdma', category: 'Contraband Bait' },
  { term: 'parcel', category: 'Parcel Extortion' },
  { term: 'fedex', category: 'Parcel Extortion' },
  { term: 'safe account', category: 'Financial Extortion' },
  { term: 'verification account', category: 'Financial Extortion' },
  { term: 'security deposit', category: 'Financial Extortion' },
  { term: 'transfer immediately', category: 'Urgency Pressure' },
  { term: 'account freeze', category: 'Financial Scare' },
  { term: 'aadhaar', category: 'Identity Theft' },
  { term: 'sim block', category: 'Identity Theft' },
  { term: 'otp', category: 'Credential Theft' },
  { term: 'kyc', category: 'Phishing' },
];

export function extractKeywordMatches(text: string): string[] {
  const lower = text.toLowerCase();
  const matched = new Set<string>();
  for (const item of DIGITAL_ARREST_KEYWORDS) {
    if (lower.includes(item.term)) {
      matched.add(item.term);
    }
  }
  return Array.from(matched).slice(0, 12);
}

export interface AnalysisResult {
  riskScore: number;
  riskLevel: RiskLevel;
  scamType: string;
  summary: string;
  urgencyTactic: string;
  indicators: ScamIndicator[];
  recommendedActions: string[];
  matchedKeywords: string[];
}

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    riskScore: {
      type: 'integer',
      description: 'Overall digital arrest or scam risk score from 0 (completely safe) to 100 (critical scam).',
    },
    riskLevel: {
      type: 'string',
      enum: ['LOW', 'MEDIUM', 'HIGH'],
      description: 'LOW (0-34), MEDIUM (35-69), or HIGH (70-100).',
    },
    scamType: {
      type: 'string',
      description: 'Concise category, e.g., Digital Arrest (Fake Police/CBI), Customs Parcel Extortion, Safe Account Transfer Scam, KYC/OTP Phishing, or Safe Communication.',
    },
    summary: {
      type: 'string',
      description: 'Plain-language 2-sentence explanation of why this communication is safe or suspicious.',
    },
    urgencyTactic: {
      type: 'string',
      description: 'Psychological pressure tactic detected, e.g., Isolation & Secrecy, Arrest Threat, Immediate Transfer Demand, or None detected.',
    },
    indicators: {
      type: 'array',
      description: 'Specific phrases or cues found in the text that explain the risk classification.',
      items: {
        type: 'object',
        properties: {
          phrase: { type: 'string' },
          category: { type: 'string' },
          severity: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH'] },
          explanation: { type: 'string' },
        },
        required: ['phrase', 'category', 'severity', 'explanation'],
      },
    },
    recommendedActions: {
      type: 'array',
      description: '3 to 4 concrete, calm, actionable safety steps tailored to the user.',
      items: { type: 'string' },
    },
  },
  required: [
    'riskScore',
    'riskLevel',
    'scamType',
    'summary',
    'urgencyTactic',
    'indicators',
    'recommendedActions',
  ],
};

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export async function analyzeCommunication(params: {
  text: string;
  channel: ScanChannel;
  sender?: string;
}): Promise<AnalysisResult> {
  const ai = createGeminiClient();
  const matchedKeywords = extractKeywordMatches(params.text);

  const systemInstruction = `You are a cybersecurity and digital arrest scam analyst protecting everyday families.
Analyze the submitted communication for digital arrest fraud, impersonation of police/CBI/customs/NCB/courts/RBI, fake arrest warrants, video-call interrogation coercion, isolation tactics ("stay on call", "do not tell family"), "safe account" money transfer extortion, Aadhaar/SIM threats, and phishing.
Important facts: real police, courts, and government agencies never conduct arrests over video calls or demand money transfers to "verification" or "safe" accounts.
Always return accurate JSON matching the schema. Be calm, clear, and practical. Do not exaggerate harmless messages.`;

  const prompt = [
    `Channel: ${params.channel}`,
    params.sender ? `Sender/Caller label: ${params.sender}` : 'Sender/Caller label: Unknown',
    `Communication content:\n"""\n${params.text}\n"""`,
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-3.5-flash-lite',
    system_instruction: systemInstruction,
    input: prompt,
    store: false,
    generation_config: {
      thinking_level: 'minimal',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: ANALYSIS_SCHEMA,
    },
  });

  const rawJson = interaction.output_text?.trim();
  if (!rawJson) {
    throw new Error('Gemini API returned an empty analysis response.');
  }

  let parsed: Omit<AnalysisResult, 'matchedKeywords'>;
  try {
    parsed = JSON.parse(rawJson) as Omit<AnalysisResult, 'matchedKeywords'>;
  } catch {
    throw new Error('Failed to parse structured risk assessment from Gemini API.');
  }

  const clampedScore = Math.max(0, Math.min(100, Math.round(Number(parsed.riskScore) || 0)));
  const derivedLevel: RiskLevel =
    parsed.riskLevel === 'HIGH' || parsed.riskLevel === 'MEDIUM' || parsed.riskLevel === 'LOW'
      ? parsed.riskLevel
      : clampedScore >= 70
        ? 'HIGH'
        : clampedScore >= 35
          ? 'MEDIUM'
          : 'LOW';

  return {
    riskScore: clampedScore,
    riskLevel: derivedLevel,
    scamType: String(parsed.scamType || 'Unclassified Communication').slice(0, 120),
    summary: String(parsed.summary || '').slice(0, 600),
    urgencyTactic: String(parsed.urgencyTactic || 'None detected').slice(0, 120),
    indicators: Array.isArray(parsed.indicators)
      ? parsed.indicators.slice(0, 6).map((item) => ({
          phrase: String(item.phrase || '').slice(0, 120),
          category: String(item.category || 'Indicator').slice(0, 60),
          severity:
            item.severity === 'HIGH' || item.severity === 'MEDIUM' || item.severity === 'LOW'
              ? item.severity
              : derivedLevel,
          explanation: String(item.explanation || '').slice(0, 260),
        }))
      : [],
    recommendedActions: Array.isArray(parsed.recommendedActions)
      ? parsed.recommendedActions.slice(0, 5).map((a) => String(a).slice(0, 220))
      : [],
    matchedKeywords,
  };
}
