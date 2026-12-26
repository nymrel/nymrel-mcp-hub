/**
 * Model Context Protocol (MCP) TypeScript Type Definitions
 * Supported eras: MCP 2026-07-28 stateless requests and initialize-based legacy revisions.
 * Copyright (c) 2026 Nymrel / JalenBuilds LLC
 */

export interface JSONRPCRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, any>;
}

export interface JSONRPCResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: any;
  error?: {
    code: number;
    message: string;
    data?: any;
  };
}

export interface MCPToolParameterProperty {
  minLength?: number;
  pattern?: string;
  type: string;
  description?: string;
  enum?: string[];
  items?: {
    type: string;
    additionalProperties?: boolean;
    properties?: Record<string, MCPToolParameterProperty>;
    required?: string[];
  };
  properties?: Record<string, MCPToolParameterProperty>;
  required?: string[];
  default?: any;
}

export interface MCPToolInputSchema {
  dependentRequired?: Record<string, string[]>;
  type: 'object';
  properties: Record<string, MCPToolParameterProperty>;
  required?: string[];
  additionalProperties?: boolean;
}

export interface MCPToolDefinition {
  name: string;
  description: string;
  inputSchema: MCPToolInputSchema;
  tags?: string[];
}

export interface MCPResourceDefinition {
  uri: string;
  name: string;
  mimeType: string;
  description: string;
}

export interface MCPPromptArgument {
  name: string;
  description?: string;
  required?: boolean;
}

export interface MCPPromptDefinition {
  name: string;
  description: string;
  arguments?: MCPPromptArgument[];
}

export interface MCPPromptMessage {
  role: 'user' | 'assistant' | 'system';
  content: {
    type: 'text' | 'image' | 'resource';
    text?: string;
    data?: string;
    mimeType?: string;
  };
}

export interface ToolExecutionResult {
  content: Array<{
    type: 'text' | 'image' | 'resource';
    text?: string;
    data?: string;
    mimeType?: string;
  }>;
  isError?: boolean;
}
