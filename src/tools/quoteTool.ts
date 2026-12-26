/** Fixed local illustration only. No quote commitment, merchant, or payment. */
import { createHash } from 'node:crypto';
import { MCPToolDefinition, ToolExecutionResult } from '../types/index.js';

export const quoteToolDefinition: MCPToolDefinition = {
  name: 'nymrel_headless_quote',
  description: 'Calculates an illustrative local USD estimate from a fixed formula. Not a binding merchant quote, lead submission, booking, or payment.',
  inputSchema: {
    type: 'object', additionalProperties: false,
    properties: {
      preset: { type: 'string', enum: ['software', 'saas', 'contractor'], description: 'Supported local calculation preset', default: 'software' },
      scope: { type: 'string', enum: ['small', 'medium', 'enterprise'], default: 'medium' },
      featuresCount: { type: 'integer', description: 'Nonnegative whole feature count; result must fit safe integer range', default: 3 },
      rushDelivery: { type: 'boolean', description: 'Whether accelerated illustrative timing is requested', default: false },
      currency: { type: 'string', enum: ['USD'], description: 'USD local calculation; no FX or other currency pricing available', default: 'USD' }
    }
  }
};

function error(code: string, message: string): ToolExecutionResult {
  return { content: [{ type: 'text', text: JSON.stringify({ status: 'error', code, message, retryable: false, purchaseAuthorized: false, paymentPerformed: false }, null, 2) }], isError: true };
}

export async function executeQuote(args: { preset?: string; scope?: string; featuresCount?: number; rushDelivery?: boolean; currency?: string }): Promise<ToolExecutionResult> {
  if (!args || typeof args !== 'object' || Array.isArray(args) || Object.keys(args).some(key => !['preset', 'scope', 'featuresCount', 'rushDelivery', 'currency'].includes(key))) {
    return error('INVALID_ARGUMENTS', 'Provide only supported quote fields.');
  }
  // Apply defaults only to absent fields; explicit zero is meaningful.
  const preset = Object.hasOwn(args, 'preset') ? args.preset : 'software';
  const scope = Object.hasOwn(args, 'scope') ? args.scope : 'medium';
  const count = Object.hasOwn(args, 'featuresCount') ? args.featuresCount : 3;
  const rush = Object.hasOwn(args, 'rushDelivery') ? args.rushDelivery : false;
  const currency = Object.hasOwn(args, 'currency') ? args.currency : 'USD';
  if (typeof preset !== 'string' || typeof scope !== 'string' || !['software', 'saas', 'contractor'].includes(preset) ||
      !['small', 'medium', 'enterprise'].includes(scope) || typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0 || typeof rush !== 'boolean' || typeof currency !== 'string') {
    return error('INVALID_OR_UNSUPPORTED_ARGUMENT', 'Use a supported preset, scope, nonnegative whole count, boolean rushDelivery and USD.');
  }
  if (currency !== 'USD') return error('UNSUPPORTED_CURRENCY', 'The local formula is USD only; no FX or other currency prices are verified.');
  const presets = { software: [2500n, 100n, 14n], saas: [4500n, 120n, 21n], contractor: [1800n, 90n, 10n] } as const;
  const scopes = { small: [70n, 60n], medium: [100n, 100n], enterprise: [250n, 220n] } as const;
  const [base, multiplier, days] = presets[preset as keyof typeof presets];
  const [scopeMultiplier, dayMultiplier] = scopes[scope as keyof typeof scopes];
  const tier = (base * multiplier * scopeMultiplier + 5000n) / 10000n;
  const addon = BigInt(count) * 450n;
  const total = rush ? ((tier + addon) * 135n + 50n) / 100n : tier + addon;
  const low = (total * 90n + 50n) / 100n;
  const high = (total * 115n + 50n) / 100n;
  if ([tier, addon, total, low, high].some(value => value > BigInt(Number.MAX_SAFE_INTEGER))) {
    return error('ESTIMATE_OUT_OF_RANGE', 'The resulting price exceeds safe integer representation.');
  }
  const normalDays = Number((days * dayMultiplier + 50n) / 100n);
  const estimateDays = rush ? Math.max(3, Math.round(normalDays / 2)) : normalDays;
  const normalized = { preset, scope, featuresCount: count, rushDelivery: rush, currency };
  const quote = {
    status: 'estimate', quoteId: `quote-${createHash('sha256').update(JSON.stringify(normalized)).digest('hex')}`,
    quoteStatus: 'ILLUSTRATIVE_ESTIMATE_NOT_A_BINDING_QUOTE', generatedAt: new Date().toISOString(),
    preset, scope, currency, featuresCount: count,
    pricing: { estimatedCost: Number(total), range: { min: Number(low), max: Number(high) }, breakdown: { baseTier: Number(tier), featuresAddon: Number(addon), rushMultiplier: rush ? '1.35x' : '1.0x' } },
    timeline: { estimatedDeliveryDays: estimateDays, rushAccelerated: rush },
    paymentTerms: null, designAesthetics: 'Nymrel Warm Paper (#FAF8F2, #2A332E, #A8541F)', purchaseAuthorized: false, paymentPerformed: false, leadCaptured: false,
    receiptScope: 'DETERMINISTIC_LOCAL_CALCULATION_ONLY', durableReceipt: false
  };
  return { content: [{ type: 'text', text: JSON.stringify(quote, null, 2) }] };
}
