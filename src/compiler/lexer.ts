/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Token, TokenType } from '../types';

const KEYWORDS = new Set([
  'auth', 'with', 'role', 'secure', 'sandbox', 'allow', 'deny',
  'gate', 'requires', 'approval', 'audit', 'print', 'true', 'false'
]);

const DATATYPES = new Set([
  'string', 'int', 'bool',
  'secure<aes_gcm>', 'secure<chacha20_poly1305>',
  'quantum_secure<ml_kem>', 'quantum_secure<ml_dsa>'
]);

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let current = 0;
  let line = 1;
  let col = 1;

  while (current < source.length) {
    let char = source[current];

    const advance = () => {
      current++;
      col++;
    };

    const newline = () => {
      line++;
      col = 1;
      current++;
    };

    // Handle whitespace
    if (char === ' ' || char === '\t' || char === '\r') {
      advance();
      continue;
    }

    if (char === '\n') {
      newline();
      continue;
    }

    // Handle comments (single-line or block)
    if (char === '/' && source[current + 1] === '/') {
      while (current < source.length && source[current] !== '\n') {
        current++;
      }
      newline();
      continue;
    }

    // Handle punctuation
    if ([';', ',', '{', '}', '(', ')', '[', ']'].includes(char)) {
      tokens.push({
        type: 'PUNCTUATION',
        value: char,
        line,
        column: col
      });
      advance();
      continue;
    }

    // Handle strings
    if (char === '"' || char === "'") {
      const quoteType = char;
      let val = '';
      const startCol = col;
      advance(); // skip quote

      while (current < source.length && source[current] !== quoteType) {
        if (source[current] === '\n') {
          line++;
          col = 1;
        }
        val += source[current];
        current++;
        col++;
      }

      if (current < source.length) {
        advance(); // skip closing quote
      }

      tokens.push({
        type: 'STRING',
        value: val,
        line,
        column: startCol
      });
      continue;
    }

    // Handle operators and assignments
    if (['=', '+', '-', '*', '/', '<', '>', '!', '&', '|'].includes(char)) {
      let op = char;
      const startCol = col;
      advance();

      // Check double-character operators
      const nextChar = source[current];
      if (
        (op === '=' && nextChar === '=') ||
        (op === '!' && nextChar === '=') ||
        (op === '&' && nextChar === '&') ||
        (op === '|' && nextChar === '|')
      ) {
        op += nextChar;
        advance();
      }

      tokens.push({
        type: 'OPERATOR',
        value: op,
        line,
        column: startCol
      });
      continue;
    }

    // Handle digits
    if (/[0-9]/.test(char)) {
      let val = '';
      const startCol = col;
      while (current < source.length && /[0-9]/.test(source[current])) {
        val += source[current];
        advance();
      }
      tokens.push({
        type: 'NUMBER',
        value: val,
        line,
        column: startCol
      });
      continue;
    }

    // Handle keywords, identifiers, and custom complex types
    if (/[a-zA-Z_]/.test(char)) {
      let val = '';
      const startCol = col;

      while (
        current < source.length &&
        (/[a-zA-Z0-9_\-<>]/.test(source[current]))
      ) {
        val += source[current];
        advance();
      }

      // Categorize word
      if (KEYWORDS.has(val)) {
        tokens.push({
          type: 'KEYWORD',
          value: val,
          line,
          column: startCol
        });
      } else if (DATATYPES.has(val)) {
        tokens.push({
          type: 'DATATYPE',
          value: val,
          line,
          column: startCol
        });
      } else {
        tokens.push({
          type: 'IDENTIFIER',
          value: val,
          line,
          column: startCol
        });
      }
      continue;
    }

    // Fallback for unknown tokens
    tokens.push({
      type: 'UNKNOWN',
      value: char,
      line,
      column: col
    });
    advance();
  }

  tokens.push({
    type: 'EOF',
    value: 'EOF',
    line,
    column: col
  });

  return tokens;
}
