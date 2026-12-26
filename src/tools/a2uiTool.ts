/**
 * A2UI Warm Paper Decision Card Generator Tool
 * Google Agent-to-UI (A2UI v0.8) declarative JSON spec generator
 * via a2ui-warm-paper
 */

import { MCPToolDefinition, ToolExecutionResult } from '../types/index.js';

export const a2uiToolDefinition: MCPToolDefinition = {
  name: 'nymrel_a2ui_render',
  description: 'Generates a local A2UI-style decision card from caller-supplied text. Labels are presentation only, not verified evidence or authorization; no action is executed.',
  inputSchema: {
    type: 'object', additionalProperties: false,
    properties: {
      title: {
        type: 'string',
        description: 'Human-facing title of the decision or review card'
      },
      summary: {
        type: 'string',
        description: 'Concise explanation of the action needing human approval'
      },
      category: {
        type: 'string',
        enum: ['approval', 'diff_review', 'parameter_tuning', 'confirmation'],
        description: 'Card interaction type',
        default: 'approval'
      },
      fields: {
        type: 'array',
        description: 'List of key-value attributes to display',
        items: {
          type: 'object', additionalProperties: false,
          required: ['label', 'value'],
          properties: {
            label: { type: 'string' },
            value: { type: 'string' }
          }
        }
      },
      actions: {
        type: 'array',
        description: 'List of available human actions (default: ["Approve", "Deny", "Amend"])',
        items: {
          type: 'string'
        }
      }
    },
    required: ['title', 'summary']
  }
};

const categories = ['approval', 'diff_review', 'parameter_tuning', 'confirmation'];
const fields = ['title', 'summary', 'category', 'fields', 'actions'];
function record(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

export async function executeA2ui(args: unknown): Promise<ToolExecutionResult> {
  if (!record(args) || Object.keys(args).some(k => !fields.includes(k)) ||
      typeof args.title !== 'string' || typeof args.summary !== 'string' ||
      (Object.hasOwn(args, 'category') && (typeof args.category !== 'string' || !categories.includes(args.category))) ||
      (Object.hasOwn(args, 'fields') && (!Array.isArray(args.fields) || !args.fields.every(f =>
        record(f) && Object.keys(f).every(k => k === 'label' || k === 'value') &&
        typeof f.label === 'string' && typeof f.value === 'string'))) ||
      (Object.hasOwn(args, 'actions') && (!Array.isArray(args.actions) || !args.actions.every(a => typeof a === 'string')))) {
    return { content: [{ type: 'text', text: JSON.stringify({
      status: 'error', code: 'INVALID_CARD_ARGUMENTS', retryable: false,
      message: 'Supply title and summary strings and optional supported category, label/value fields, and action labels.',
      executionAuthorized: false, actionExecuted: false
    }, null, 2) }], isError: true };
  }
  const category = (args.category ?? 'approval') as string;
  const actions = (args.actions ?? ['Approve', 'Deny', 'Amend']) as string[];

  const a2uiSpec = {
    schemaVersion: '0.8.0',
    type: 'a2ui.card.decision',
    evidenceStatus: 'CALLER_SUPPLIED_PRESENTATION_ONLY',
    executionAuthorized: false,
    actionExecuted: false,
    theme: {
      name: 'Nymrel Warm Paper',
      surfaceBg: '#FAF8F2',
      headerBg: '#F4F0E6',
      textPrimary: '#2A332E',
      accent: '#A8541F',
      border: '1px solid rgba(42, 51, 46, 0.15)',
      borderRadius: '8px'
    },
    header: {
      title: args.title,
      badge: category.toUpperCase(),
      timestamp: new Date().toISOString()
    },
    body: {
      summary: args.summary,
      attributes: args.fields ?? []
    },
    actions: actions.map((actName, idx) => ({
      id: `act-${idx + 1}`,
      label: actName,
      style: actName === 'Approve' ? 'primary' : actName === 'Deny' ? 'danger' : 'secondary',
      color: actName === 'Approve' ? '#2A332E' : actName === 'Deny' ? '#A8541F' : '#5A635E'
    }))
  };

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(a2uiSpec, null, 2)
      }
    ]
  };
}
