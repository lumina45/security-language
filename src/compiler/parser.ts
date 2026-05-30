/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Token, ASTNode } from '../types';

export class Parser {
  private tokens: Token[];
  private current = 0;

  constructor(tokens: Token[]) {
    // Filter out unknown tokens for parsing safety
    this.tokens = tokens.filter(t => t.type !== 'UNKNOWN');
  }

  private peek(): Token {
    return this.tokens[this.current];
  }

  private previous(): Token {
    return this.tokens[this.current - 1];
  }

  private isAtEnd(): boolean {
    return this.peek().type === 'EOF';
  }

  private advance(): Token {
    if (!this.isAtEnd()) {
      this.current++;
    }
    return this.previous();
  }

  private check(type: string, value?: string): boolean {
    if (this.isAtEnd()) return false;
    const tok = this.peek();
    if (tok.type !== type) return false;
    if (value !== undefined && tok.value !== value) return false;
    return true;
  }

  private match(type: string, value?: string): boolean {
    if (this.check(type, value)) {
      this.advance();
      return true;
    }
    return false;
  }

  private consume(type: string, message: string, value?: string): Token {
    if (this.check(type, value)) {
      return this.advance();
    }
    const tok = this.peek();
    throw new Error(`[Line ${tok.line}, Col ${tok.column}] Parser Error: ${message}. Got '${tok.value}'`);
  }

  public parse(): ASTNode {
    const body: ASTNode[] = [];
    while (!this.isAtEnd()) {
      try {
        const stmt = this.declaration();
        if (stmt) body.push(stmt);
      } catch (err: any) {
        // Simple error recovery: consume until semicolon or closing brace
        this.synchronize();
        throw err;
      }
    }
    return {
      type: 'Program',
      body
    };
  }

  private declaration(): ASTNode {
    if (this.check('DATATYPE')) {
      return this.varDeclaration();
    }
    return this.statement();
  }

  private varDeclaration(): ASTNode {
    const datatypeToken = this.advance(); // consume datatype
    const nameToken = this.consume('IDENTIFIER', 'Expect variable name');
    
    let expr: ASTNode | undefined;
    if (this.match('OPERATOR', '=')) {
      expr = this.expression();
    }
    this.consume('PUNCTUATION', "Expect ';' after variable declaration", ';');

    return {
      type: 'VariableDeclaration',
      dataType: datatypeToken.value,
      name: nameToken.value,
      body: expr,
      line: datatypeToken.line
    };
  }

  private statement(): ASTNode {
    if (this.match('KEYWORD', 'auth')) {
      return this.authStatement();
    }
    if (this.match('KEYWORD', 'sandbox')) {
      return this.sandboxStatement();
    }
    if (this.match('KEYWORD', 'gate')) {
      return this.gateStatement();
    }
    if (this.match('KEYWORD', 'audit')) {
      return this.auditStatement();
    }
    return this.expressionStatement();
  }

  private authStatement(): ASTNode {
    const userRoleToken = this.consume('IDENTIFIER', "Expect user actor identifier after 'auth'");
    this.consume('KEYWORD', "Expect 'with' keyword following auth username", 'with');
    this.consume('KEYWORD', "Expect 'role' keyword following 'with'", 'role');
    const roleNameToken = this.consume('STRING', 'Expect string literal for role designation');
    const body = this.block();

    return {
      type: 'AuthBlock',
      name: userRoleToken.value,
      role: roleNameToken.value,
      body,
      line: userRoleToken.line
    };
  }

  private sandboxStatement(): ASTNode {
    const sandboxNameToken = this.consume('IDENTIFIER', 'Expect identifier for sandbox designation');
    this.consume('PUNCTUATION', "Expect '{' before sandbox specifications", '{');

    const allowedOps: string[] = [];
    const deniedOps: string[] = [];

    while (!this.check('PUNCTUATION', '}') && !this.isAtEnd()) {
      if (this.match('KEYWORD', 'allow')) {
        const actionType = this.consume('IDENTIFIER', "Expect action type (e.g. 'network', 'file_access') after 'allow'").value;
        const resource = this.consume('STRING', "Expect string resource path or destination").value;
        this.consume('PUNCTUATION', "Expect ';' after rule entry", ';');
        allowedOps.push(`${actionType}:${resource}`);
      } else if (this.match('KEYWORD', 'deny')) {
        const actionType = this.consume('IDENTIFIER', "Expect action type (e.g. 'network', 'file_access') after 'deny'").value;
        const resource = this.consume('STRING', "Expect string resource path or destination").value;
        this.consume('PUNCTUATION', "Expect ';' after rule entry", ';');
        deniedOps.push(`${actionType}:${resource}`);
      } else {
        throw new Error(`[Line ${this.peek().line}] Sandbox block only permits 'allow' and 'deny' access rules.`);
      }
    }

    this.consume('PUNCTUATION', "Expect '}' closing sandbox rules", '}');

    return {
      type: 'SandboxBlock',
      sandboxName: sandboxNameToken.value,
      allowedOps,
      deniedOps,
      line: sandboxNameToken.line
    };
  }

  private gateStatement(): ASTNode {
    this.consume('PUNCTUATION', "Expect '[' for signing entity roster", '[');
    const requiredSigs: string[] = [];
    if (!this.check('PUNCTUATION', ']')) {
      do {
        const signee = this.consume('IDENTIFIER', 'Expect signing identity identifier').value;
        requiredSigs.push(signee);
      } while (this.match('PUNCTUATION', ','));
    }
    this.consume('PUNCTUATION', "Expect ']' to seal signing entitity roster", ']');
    this.consume('KEYWORD', "Expect 'requires' specifying requirements", 'requires');
    const countToken = this.consume('NUMBER', 'Expect number for required signatory count');
    this.consume('KEYWORD', "Expect 'approval' specifying approval criteria", 'approval');
    const body = this.block();

    return {
      type: 'GateBlock',
      requiredSigs,
      requiredCount: parseInt(countToken.value, 10),
      body,
      line: countToken.line
    };
  }

  private auditStatement(): ASTNode {
    this.consume('PUNCTUATION', "Expect '(' before auditing logs message", '(');
    const auditMsgToken = this.consume('STRING', 'Expect auditing string logs message');
    this.consume('PUNCTUATION', "Expect ')' following log assertion", ')');
    const body = this.block();

    return {
      type: 'AuditStatement',
      auditMessage: auditMsgToken.value,
      body,
      line: auditMsgToken.line
    };
  }

  private expressionStatement(): ASTNode {
    const expr = this.expression();
    this.consume('PUNCTUATION', "Expect ';' after statement expressions", ';');
    return {
      type: 'ExpressionStatement',
      body: expr,
      line: expr.line
    };
  }

  private expression(): ASTNode {
    return this.assignment();
  }

  private assignment(): ASTNode {
    const expr = this.equality();

    if (this.match('OPERATOR', '=')) {
      const equals = this.previous();
      const value = this.assignment();

      if (expr.type === 'Identifier') {
        return {
          type: 'VariableDeclaration', // Handle re-assignment at variable scope
          name: expr.name,
          body: value,
          line: equals.line
        };
      }
      throw new Error(`[Line ${equals.line}] Invalid assignment targets. Only variables support assignment.`);
    }

    return expr;
  }

  private equality(): ASTNode {
    let expr = this.comparison();

    while (this.match('OPERATOR', '==') || this.match('OPERATOR', '!=')) {
      const oper = this.previous();
      const right = this.comparison();
      expr = {
        type: 'BinaryExpression',
        operator: oper.value,
        left: expr,
        right,
        line: oper.line
      };
    }

    return expr;
  }

  private comparison(): ASTNode {
    let expr = this.term();

    while (
      this.match('OPERATOR', '>') ||
      this.match('OPERATOR', '>=') ||
      this.match('OPERATOR', '<') ||
      this.match('OPERATOR', '<=')
    ) {
      const oper = this.previous();
      const right = this.term();
      expr = {
        type: 'BinaryExpression',
        operator: oper.value,
        left: expr,
        right,
        line: oper.line
      };
    }

    return expr;
  }

  private term(): ASTNode {
    let expr = this.factor();

    while (this.match('OPERATOR', '+') || this.match('OPERATOR', '-')) {
      const oper = this.previous();
      const right = this.factor();
      expr = {
        type: 'BinaryExpression',
        operator: oper.value,
        left: expr,
        right,
        line: oper.line
      };
    }

    return expr;
  }

  private factor(): ASTNode {
    let expr = this.primary();

    while (this.match('OPERATOR', '*') || this.match('OPERATOR', '/')) {
      const oper = this.previous();
      const right = this.primary();
      expr = {
        type: 'BinaryExpression',
        operator: oper.value,
        left: expr,
        right,
        line: oper.line
      };
    }

    return expr;
  }

  private primary(): ASTNode {
    if (this.match('KEYWORD', 'true')) return { type: 'Literal', value: true, line: this.previous().line };
    if (this.match('KEYWORD', 'false')) return { type: 'Literal', value: false, line: this.previous().line };

    if (this.match('NUMBER')) {
      return { type: 'Literal', value: parseInt(this.previous().value, 10), line: this.previous().line };
    }

    if (this.match('STRING')) {
      return { type: 'Literal', value: this.previous().value, line: this.previous().line };
    }

    if (this.match('IDENTIFIER')) {
      const name = this.previous().value;
      if (this.match('PUNCTUATION', '(')) {
        // This is a function/procedure call expression, like print(...)
        const args: ASTNode[] = [];
        if (!this.check('PUNCTUATION', ')')) {
          do {
            args.push(this.expression());
          } while (this.match('PUNCTUATION', ','));
        }
        this.consume('PUNCTUATION', "Expect ')' sealing call arguments", ')');
        return {
          type: 'ExpressionStatement', // Standard built-in print call
          name, // e.g. "print"
          body: args,
          line: this.previous().line
        };
      }
      return { type: 'Identifier', name, line: this.previous().line };
    }

    if (this.match('PUNCTUATION', '(')) {
      const expr = this.expression();
      this.consume('PUNCTUATION', "Expect ')' sealing groupings", ')');
      return expr;
    }

    throw new Error(`[Line ${this.peek().line}] Unexpected token structure encountered: '${this.peek().value}'`);
  }

  private block(): ASTNode {
    this.consume('PUNCTUATION', "Expect '{' leading scopes block", '{');
    const statements: ASTNode[] = [];
    while (!this.check('PUNCTUATION', '}') && !this.isAtEnd()) {
      statements.push(this.declaration());
    }
    this.consume('PUNCTUATION', "Expect '}' ending block scopes", '}');
    return {
      type: 'Block',
      body: statements
    };
  }

  private synchronize() {
    this.advance();
    while (!this.isAtEnd()) {
      if (this.previous().value === ';') return;
      switch (this.peek().value) {
        case 'auth':
        case 'sandbox':
        case 'gate':
        case 'audit':
        case 'int':
        case 'string':
        case 'bool':
        case 'secure':
          return;
      }
      this.advance();
    }
  }
}
