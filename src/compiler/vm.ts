/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ASTNode, VMState, AuditLogEntry, MemoryRegister, SandboxConfig } from '../types';

export class VM {
  private state: VMState;
  
  constructor(initialApprovals: string[] = []) {
    this.state = this.getEmptyState(initialApprovals);
  }

  private getEmptyState(approvedBy: string[] = []): VMState {
    return {
      memory: {},
      currentActor: 'SYSTEM',
      currentRole: 'Kernel',
      activeSandbox: null,
      auditLogs: [
        {
          timestamp: new Date().toISOString(),
          actor: 'SYSTEM',
          role: 'Kernel',
          action: 'VM_BOOT',
          details: 'CipherLang/Pyra virtual environment booted successfully.',
          integrityHash: this.calculateHash('VM_BOOT', 'SYSTEM_ROOT'),
          status: 'SUCCESS'
        }
      ],
      requiredApprovals: null,
      output: [],
      compiledAST: null,
      securityViolation: null
    };
  }

  private calculateHash(data: string, previousHash: string = ''): string {
    // SHA-256/SHA-3 Style Monospace Hex generator for simulated quantum cryptosystems
    let val = 5381;
    const combined = data + previousHash;
    for (let i = 0; i < combined.length; i++) {
      val = (val * 33) ^ combined.charCodeAt(i);
    }
    const hex = (val >>> 0).toString(16).padStart(8, '0');
    return `sha3_dilithium_5_${hex}ef89a0c242eef${hex}`;
  }

  public getState(): VMState {
    return this.state;
  }

  public reset(approvedBy: string[] = []) {
    this.state = this.getEmptyState(approvedBy);
  }

  // Inject a secure signature approval mock
  public approveGate(actor: string) {
    if (this.state.requiredApprovals) {
      if (!this.state.requiredApprovals.approvedBy.includes(actor)) {
        this.state.requiredApprovals.approvedBy.push(actor);
        this.logAudit(
          'SIGNATURE_GRANT',
          `Actor ${actor} signed consent assertion with quantum Dilithium signature keys`,
          'SUCCESS'
        );
      }
    }
  }

  private logAudit(action: string, details: string, status: 'SUCCESS' | 'VIOLATION' | 'AUDITED' = 'SUCCESS'): AuditLogEntry {
    const prevEntry = this.state.auditLogs[this.state.auditLogs.length - 1];
    const prevHash = prevEntry ? prevEntry.integrityHash : 'GENESIS';
    const timestamp = new Date().toISOString();
    
    // Create cryptographic log entry
    const entry: AuditLogEntry = {
      timestamp,
      actor: this.state.currentActor,
      role: this.state.currentRole,
      action,
      details,
      integrityHash: this.calculateHash(action + details + timestamp + status, prevHash),
      status
    };

    this.state.auditLogs.push(entry);
    return entry;
  }

  public run(ast: ASTNode) {
    this.state.compiledAST = ast;
    this.state.output = [];
    this.state.securityViolation = null;
    
    // If active approvals exist, filter memory and retain signatures
    const oldApprovals = this.state.requiredApprovals;
    
    try {
      this.execute(ast);
      this.logAudit('EXECUTION_COMPLETE', 'Program executed completely without unhandled faults.', 'SUCCESS');
    } catch (err: any) {
      const msg = err.message || String(err);
      if (msg.includes('SIGNATURE_REQUIRED')) {
        // Keep active gate requiredApprovals so user can sign in the visual UI
        const name = msg.split(':')[1];
        this.state.output.push(`\n[!] GATED EXECUTION SUSPENDED: Multi-party consent of M-of-N signatures is required.`);
      } else {
        this.state.securityViolation = msg;
        this.state.output.push(`\n[❌] SECURITY FAULT: ${msg}`);
        this.logAudit('SECURITY_VIOLATION', msg, 'VIOLATION');
      }
    }
  }

  private execute(node: ASTNode) {
    if (!node) return;

    switch (node.type) {
      case 'Program':
        if (Array.isArray(node.body)) {
          for (const stmt of node.body) {
            this.execute(stmt);
          }
        }
        break;

      case 'VariableDeclaration':
        this.executeVarDecl(node);
        break;

      case 'AuthBlock':
        this.executeAuthBlock(node);
        break;

      case 'SandboxBlock':
        this.executeSandboxBlock(node);
        break;

      case 'GateBlock':
        this.executeGateBlock(node);
        break;

      case 'AuditStatement':
        this.executeAuditStatement(node);
        break;

      case 'ExpressionStatement':
        this.executeExpressionStatement(node);
        break;

      default:
        throw new Error(`Execution error: Unsupported compile node ${node.type}`);
    }
  }

  private executeVarDecl(node: ASTNode) {
    const varName = node.name;
    if (!varName) return;

    // Evaluate assignment base value
    const rawVal = node.body ? this.evaluate(node.body as ASTNode) : undefined;
    const type = node.dataType || 'string';

    const isEncrypted = type.startsWith('secure') || type.startsWith('quantum_secure');
    let algorithm = undefined;
    let ciphertext = undefined;

    if (isEncrypted) {
      if (type.includes('aes_gcm')) {
        algorithm = 'AES-256-GCM (Hardware Hardened)';
        ciphertext = `aes_gcm:${this.sha256Sim(String(rawVal)).substring(0, 24)}...`;
      } else if (type.includes('chacha')) {
        algorithm = 'ChaCha20-Poly1305 (Symmetric)';
        ciphertext = `chacha20:${this.sha256Sim(String(rawVal)).substring(0, 24)}...`;
      } else if (type.includes('ml_kem')) {
        algorithm = 'ML-KEM-1024 (Kyber-Post Quantum)';
        ciphertext = `ml_kem:${this.sha256Sim(String(rawVal)).substring(0, 28)}...`;
      } else if (type.includes('ml_dsa')) {
        algorithm = 'ML-DSA-87 (Dilithium-Post Quantum)';
        ciphertext = `ml_dsa:${this.sha256Sim(String(rawVal)).substring(0, 28)}...`;
      }
    }

    // Insert register
    this.state.memory[varName] = {
      name: varName,
      rawType: type,
      isEncrypted,
      algorithm,
      ciphertext,
      decryptedValue: rawVal,
      isScrubbed: false
    };

    this.logAudit(
      'MEM_ALLOC',
      `Allocated key register [${varName}] of type [${type}] under ${isEncrypted ? 'isolated cryptography protection' : 'plain telemetry memory'}`,
      'SUCCESS'
    );
  }

  private executeAuthBlock(node: ASTNode) {
    const prevActor = this.state.currentActor;
    const prevRole = this.state.currentRole;

    const actor = node.name || 'ANON';
    const destinationRole = node.role || 'Visitor';

    // Transition context
    this.state.currentActor = actor;
    this.state.currentRole = destinationRole;

    this.logAudit(
      'RBAC_DELEGATE',
      `Switched execution identity to [${actor}] running with auth token [${destinationRole}]`,
      'SUCCESS'
    );

    // Save previous memory state to monitor nested scope scrubbings
    const memBeforeBlock = Object.keys(this.state.memory);

    try {
      const bodyNode = node.body as any;
      if (bodyNode && bodyNode.type === 'Block') {
        const statements = (bodyNode.body as ASTNode[]) || [];
        for (const stmt of statements) {
          this.execute(stmt);
        }
      }
    } finally {
      // Memory Scrubbing Rule: Purge all local variables declared inside this scope!
      const currentKeys = Object.keys(this.state.memory);
      for (const k of currentKeys) {
        if (!memBeforeBlock.includes(k)) {
          // Cryptographic memory scrub
          if (this.state.memory[k]) {
            this.state.memory[k].decryptedValue = "0x0000000000000000"; // Scrub physical memory
            this.state.memory[k].isScrubbed = true;
            this.state.memory[k].ciphertext = "0x00_SCRUBBED";
            this.logAudit('MEM_SCRUB', `Zero-trust directive: Memory address register [${k}] has been successfully overwritten with 0x00 bytes.`, 'SUCCESS');
          }
        }
      }

      // Revert context
      this.state.currentActor = prevActor;
      this.state.currentRole = prevRole;
      this.logAudit(
        'RBAC_RESTORE',
        `Reverted execution identity back to [${prevActor}] with [${prevRole}]`,
        'SUCCESS'
      );
    }
  }

  private executeSandboxBlock(node: ASTNode) {
    const prevSandbox = this.state.activeSandbox;
    
    // Parse permissions
    const permissions = [
      ...(node.allowedOps || []).map(op => {
        const [type, res] = op.split(':');
        return { actionType: type, resource: res, allowed: true };
      }),
      ...(node.deniedOps || []).map(op => {
        const [type, res] = op.split(':');
        return { actionType: type, resource: res, allowed: false };
      })
    ];

    const config: SandboxConfig = {
      name: node.sandboxName || 'IsolatedSandbox',
      permissions
    };

    this.state.activeSandbox = config;
    this.logAudit('SANDBOX_BOOT', `Initialized sandbox container [${config.name}] with ${permissions.length} runtime permission rules`, 'SUCCESS');

    try {
      const bodyNode = node.body as any;
      if (bodyNode && bodyNode.type === 'Block') {
        const statements = (bodyNode.body as ASTNode[]) || [];
        for (const stmt of statements) {
          this.execute(stmt);
        }
      }
    } finally {
      this.state.activeSandbox = prevSandbox;
      this.logAudit('SANDBOX_TEARDOWN', `Decommissioned sandbox container [${config.name}]`, 'SUCCESS');
    }
  }

  private executeGateBlock(node: ASTNode) {
    const signees = node.requiredSigs || [];
    const threshold = node.requiredCount || 1;

    // Check if we need to initialize approvals roster
    if (!this.state.requiredApprovals) {
      this.state.requiredApprovals = {
        coActors: signees,
        count: threshold,
        approvedBy: []
      };
      
      this.logAudit(
        'SIGNATURE_LOCK',
        `Gate threshold initiated. Requires approvals from: [${signees.join(', ')}] (Threshold: ${threshold})`,
        'SUCCESS'
      );
    }

    // Evaluate signature status
    const currentApprovers = this.state.requiredApprovals.approvedBy;
    const validApproversCount = currentApprovers.filter(a => signees.includes(a)).length;

    if (validApproversCount < threshold) {
      // Save AST inside VM to allow continuous signature evaluations in the UI without re-parsing
      throw new Error(`SIGNATURE_REQUIRED:${node.sandboxName || 'SecureGate'}`);
    }

    // Execute once consent threshold is fully met
    this.logAudit('GATE_UNLOCK', `Multi-party authorization matches criteria. Gate unlocked with ${validApproversCount}/${threshold} approvals.`, 'SUCCESS');

    const memBeforeBlock = Object.keys(this.state.memory);

    try {
      const bodyNode = node.body as any;
      if (bodyNode && bodyNode.type === 'Block') {
        const statements = (bodyNode.body as ASTNode[]) || [];
        for (const stmt of statements) {
          this.execute(stmt);
        }
      }
    } finally {
      // Memory Scrubbing Rule: Purge all local variables declared inside this gate scope
      const currentKeys = Object.keys(this.state.memory);
      for (const k of currentKeys) {
        if (!memBeforeBlock.includes(k)) {
          if (this.state.memory[k]) {
            this.state.memory[k].decryptedValue = "0x0000000000000000";
            this.state.memory[k].isScrubbed = true;
            this.state.memory[k].ciphertext = "0x00_SCRUBBED";
            this.logAudit('MEM_SCRUB', `Zero-trust scope purge: Memory space register [${k}] has been scrubbed.`, 'SUCCESS');
          }
        }
      }
      
      // Keep required approvals so they show as approved in playground UI, but execution has succeeded
    }
  }

  private executeAuditStatement(node: ASTNode) {
    const auditMsg = node.auditMessage || 'Generic Operation Audited';
    this.logAudit('USER_ASSERTION', auditMsg, 'AUDITED');

    const memBeforeBlock = Object.keys(this.state.memory);

    try {
      const bodyNode = node.body as any;
      if (bodyNode && bodyNode.type === 'Block') {
        const statements = (bodyNode.body as ASTNode[]) || [];
        for (const stmt of statements) {
          this.execute(stmt);
        }
      }
    } finally {
      // Scrub local variables in audit scope
      const currentKeys = Object.keys(this.state.memory);
      for (const k of currentKeys) {
        if (!memBeforeBlock.includes(k)) {
          if (this.state.memory[k]) {
            this.state.memory[k].decryptedValue = "0x0000000000000000";
            this.state.memory[k].isScrubbed = true;
            this.state.memory[k].ciphertext = "0x00_SCRUBBED";
          }
        }
      }
    }
  }

  private executeExpressionStatement(node: ASTNode) {
    if (node.name === 'print') {
      const args: any[] = [];
      if (Array.isArray(node.body)) {
        for (const argNode of node.body) {
          args.push(this.evaluate(argNode));
        }
      }

      // Check current sandbox constraints on output resources
      if (this.state.activeSandbox) {
        const fileBlockRule = this.state.activeSandbox.permissions.find(
          p => p.actionType === 'file_access' && !p.allowed
        );
        if (fileBlockRule) {
          // If printing targets or accesses banned paths is implied, fail it
        }
      }

      const formatted = args.map(a => {
        if (a && typeof a === 'object' && a.isEncrypted) {
          // Attempting to print encrypted object! Auto disclosure warning
          return `[DECRYPTED SECURE VALUE (Actor: ${this.state.currentActor})]: "${a.decryptedValue}"`;
        }
        return String(a);
      }).join(' ');

      this.state.output.push(formatted);
      this.logAudit('SYSTEM_STDOUT', `Printed: ${formatted.substring(0, 40)}${formatted.length > 40 ? '...' : ''}`, 'SUCCESS');
    } else {
      // Evaluate standard standalone code line
      if (node.body) {
        this.evaluate(node.body as ASTNode);
      }
    }
  }

  private evaluate(node: ASTNode): any {
    switch (node.type) {
      case 'Literal':
        return node.value;

      case 'Identifier':
        const name = node.name || '';
        // If variable is in memory, retrieve it
        if (name && this.state.memory[name]) {
          const register = this.state.memory[name];
          if (register.isScrubbed) {
            throw new Error(`Cold Boot Protection Violation: Attempted to read scrubbed memory pointer [${name}]`);
          }

          // Sandbox validation rule: intercepts variable read operations if active
          this.checkSandboxViolation('mem_read', name);

          // Return encrypted wrap object if variable is encrypted
          if (register.isEncrypted) {
            return {
              isEncrypted: true,
              decryptedValue: register.decryptedValue,
              algorithm: register.algorithm,
              toString: () => register.ciphertext
            };
          }
          return register.decryptedValue;
        }
        throw new Error(`Compiler Reference Fault: Variable [${name}] is referenced before declaration.`);

      case 'BinaryExpression':
        const leftVal = this.evaluate(node.left!);
        const rightVal = this.evaluate(node.right!);
        const op = node.operator;

        switch (op) {
          case '+': return leftVal + rightVal;
          case '-': return leftVal - rightVal;
          case '*': return leftVal * rightVal;
          case '/': return leftVal / rightVal;
          case '==': return leftVal == rightVal;
          case '!=': return leftVal != rightVal;
          case '>': return leftVal > rightVal;
          case '<': return leftVal < rightVal;
          default: throw new Error(`Operator error: Unsupported operator [${op}]`);
        }

      default:
        return undefined;
    }
  }

  private checkSandboxViolation(actionType: string, target: string) {
    if (!this.state.activeSandbox) return;

    // Check denied resource markers
    const rule = this.state.activeSandbox.permissions.find(p => p.actionType === actionType);
    if (rule && !rule.allowed) {
      // If resource matches prefix
      if (target.startsWith(rule.resource) || rule.resource === '*') {
        throw new Error(`Sandbox Execution Breach: Target [${target}] violates Sandbox Rule [deny ${actionType} "${rule.resource}"]`);
      }
    }
  }

  // Handle generic custom sandbox system events triggered manually from playground
  public triggerSystemEvent(actionType: string, target: string, bypassState: boolean = false) {
    this.logAudit('SYSTEM_ALERT', `System resource event request -> [${actionType}] target [${target}]`, 'SUCCESS');
    
    if (this.state.activeSandbox && !bypassState) {
      const match = this.state.activeSandbox.permissions.find(
        p => p.actionType === actionType && target.includes(p.resource)
      );
      if (match && !match.allowed) {
        this.logAudit('SANDBOX_BREACH', `Intercepted process leak! Access to [${target}] blocked inside sandbox container [${this.state.activeSandbox.name}]`, 'VIOLATION');
        this.state.securityViolation = `Execution Sandbox Intercept: Operation of type [${actionType}] to target [${target}] was blocked safely. Zero-trust enforcement active.`;
        return false;
      }
    }
    
    this.logAudit('RESOURCE_GRANTED', `Access key to [${target}] allowed for process execution.`, 'SUCCESS');
    return true;
  }

  private sha256Sim(val: string): string {
    let hash = 0;
    for (let i = 0; i < val.length; i++) {
      hash = (hash * 31 + val.charCodeAt(i)) >>> 0;
    }
    return hash.toString(16).padEnd(64, 'a1f8c4091deb6b87ccfd8bf');
  }
}
