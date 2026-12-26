/**
 * Universal Commerce Protocol template-only readiness boundary.
 * This hub implementation does not perform a site measurement.
 */
import { MCPToolDefinition, ToolExecutionResult } from '../types/index.js';

export const ucpAuditToolDefinition: MCPToolDefinition = {
  name: 'nymrel_ucp_audit',
  description: 'Returns an unmeasured commerce-readiness template for a supplied URL or HTML. No site is fetched or measured; no purchasing authority is granted.',
  inputSchema: {
    type: 'object', additionalProperties: false,
    properties: {
      url: { type: 'string', description: 'Optional website URL label; not fetched' },
      html: { type: 'string', description: 'Optional input HTML; not analyzed by this template' },
      strictMode: { type: 'boolean', description: 'Optional strict threshold request; no measured threshold is available', default: false }
    }
  }
};

const layerNames = [
  ['discoveryCrawler', '1. Discovery & Crawler Posture'],
  ['entityGraph', '2. Entity Identity & Graph'],
  ['productSemantics', '3. Product & Offer Semantics'],
  ['machineNegotiation', '4. Machine Negotiation'],
  ['machinePayments', '5. Machine Payments (x402)'],
  ['contextOptimization', '6. Context Optimization'],
  ['deterministicTrust', '7. Deterministic Trust & Proofs']
] as const;

function result(data: Record<string, unknown>): ToolExecutionResult {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }], isError: true };
}

export async function executeUcpAudit(args: { url?: string; html?: string; strictMode?: boolean }): Promise<ToolExecutionResult> {
  // Explicit shared whitespace/control policy; JS and Python disagree on \s.
  const prohibitedUrlChars = /[\u0000-\u0020\u007f-\u009f\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]/;
  if (!args || typeof args !== 'object' || Array.isArray(args) ||
      Object.keys(args).some(key => !['url', 'html', 'strictMode'].includes(key)) ||
      (Object.hasOwn(args, 'url') && (typeof args.url !== 'string' || prohibitedUrlChars.test(args.url) || !/^[hH][tT][tT][pP][sS]?:\/\/.+$/u.test(args.url))) ||
      (Object.hasOwn(args, 'html') && typeof args.html !== 'string') ||
      (Object.hasOwn(args, 'strictMode') && typeof args.strictMode !== 'boolean')) {
    return result({ status: 'error', code: 'INVALID_ARGUMENTS', retryable: false,
      message: 'Provide only an optional HTTP(S) URL, HTML string, and boolean strictMode.', networkFetchPerformed: false, purchaseAuthorized: false });
  }
  // Preserve a simple root URL label without echoing credentials, query strings,
  // fragments, deep paths, or supplied markup. It remains an unverified label.
  const rootLabel = typeof args.url === 'string' && /^[hH][tT][tT][pP][sS]?:\/\/[A-Za-z0-9.-]+\/?$/.test(args.url) ? args.url : null;
  return result({
    status: 'unknown', code: 'MEASUREMENT_NOT_AVAILABLE', retryable: false,
    target: rootLabel, inputKind: args.url !== undefined ? 'url_label' : args.html !== undefined ? 'supplied_html' : 'none',
    templateGeneratedAt: new Date().toISOString(), auditTimestamp: null,
    auditStatus: 'NOT_MEASURED_TEMPLATE_ONLY', overallScore: null,
    letterGrade: 'NOT_ASSESSED', commerceReadiness: 'NOT_ASSESSED_NO_PAGE_FETCH',
    layers: Object.fromEntries(layerNames.map(([id]) => [id, null])),
    findings: layerNames.map(([, layer]) => ({ layer, status: 'UNVERIFIED_TEMPLATE', details: 'No site was fetched or measured.' })),
    recommendations: [], networkFetchPerformed: false, purchaseAuthorized: false,
    message: 'This tool has no measured audit engine. Use an independently authorized measurement tool and verify current evidence before making a decision.'
  });
}
