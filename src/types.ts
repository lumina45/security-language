/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Tokens represent the lexical components of CipherLang/Pyra
export type TokenType =
  | 'KEYWORD'      // auth, secure, sandbox, gate, audit, allow, deny, with, role, model, requires, approval
  | 'IDENTIFIER'   // variable/function/sandbox names
  | 'STRING'       // "string literals"
  | 'NUMBER'       // numeric values
  | 'OPERATOR'     // =, +, -, ==, !=, &&, ||, <, >
  | 'PUNCTUATION'  // ;, ,, {, }, (, ), [, ]
  | 'DATATYPE'     // string, int, bool, secure<aes_gcm>, secure<chacha>, quantum_secure<ml_kem>, quantum_secure<ml_dsa>
  | 'EOF'
  | 'UNKNOWN';

export interface Token {
  type: TokenType;
  value: string;
  line: number;
  column: number;
}

// AST Nodes for the compiler parser
export type ASTNodeType =
  | 'Program'
  | 'VariableDeclaration'
  | 'AuthBlock'
  | 'SandboxBlock'
  | 'GateBlock'
  | 'AuditStatement'
  | 'ExpressionStatement'
  | 'BinaryExpression'
  | 'Literal'
  | 'Identifier'
  | 'Block';

export interface ASTNode {
  type: ASTNodeType;
  value?: any;
  dataType?: string; // string, secure<...>, etc.
  name?: string;     // for declarations, identifiers, or scopes
  role?: string;     // for auth blocks
  sandboxName?: string;
  allowedOps?: string[];
  deniedOps?: string[];
  requiredSigs?: string[];
  requiredCount?: number;
  auditMessage?: string;
  left?: ASTNode;
  right?: ASTNode;
  operator?: string;
  body?: ASTNode[] | ASTNode;
  line?: number;
}

// Virtual Machine execution state for the interactive visualizer
export interface MemoryRegister {
  name: string;
  rawType: string;
  isEncrypted: boolean;
  algorithm?: string;
  ciphertext?: string; // encrypted visual state
  decryptedValue: any; // original decrypted value
  isScrubbed: boolean; // has it been secure-erased?
}

export interface AuditLogEntry {
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  details: string;
  integrityHash: string; // post-quantum SHA3-256 styled signature
  status: 'SUCCESS' | 'VIOLATION' | 'AUDITED';
}

export interface SandboxPermission {
  actionType: string; // e.g. "network", "file", "process", "key_creation"
  resource: string;   // e.g. "api.internal", "/etc", "stdout"
  allowed: boolean;
}

export interface SandboxConfig {
  name: string;
  permissions: SandboxPermission[];
}

export interface SignatureConsent {
  identity: string;
  hasSigned: boolean;
  timestamp?: string;
}

export interface VMState {
  memory: Record<string, MemoryRegister>;
  currentActor: string;
  currentRole: string;
  activeSandbox: SandboxConfig | null;
  auditLogs: AuditLogEntry[];
  requiredApprovals: {
    coActors: string[];
    count: number;
    approvedBy: string[];
  } | null;
  output: string[];
  compiledAST: ASTNode | null;
  securityViolation: string | null;
}

// Interactive Template configuration
export interface PyraCodeTemplate {
  id: string;
  title: string;
  category: 'Zero Trust' | 'Post-Quantum' | 'Multi-Auth' | 'Automated Audit';
  description: string;
  code: string;
}
