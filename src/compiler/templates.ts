/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PyraCodeTemplate } from '../types';

export const PYRA_TEMPLATES: PyraCodeTemplate[] = [
  {
    id: 'zero-trust',
    title: 'Zero Trust Data Vault',
    category: 'Zero Trust',
    description: 'Binds variable access to authenticated roles and ensures high-assurance memory scrubbing. Personal data is automatically wiped from memory upon block exit.',
    code: `// Define personal data using hardware-hardened AES-GCM primitives
secure<aes_gcm> string customerSsn = "555-01-4432";
string welcomeMessage = "Kernel secure zone entered.";

print(welcomeMessage);

// Authenticate scope to limited context
auth security_officer with role "SecOps" {
    // Variable can be access within block
    print("Reading SSN as SecOps actor:");
    print(customerSsn);
}

// Block exit triggers automated memory scrubbing rule.
// Non-authorized roles attempting to access customerSsn will raise security warnings.
auth vendor_guest with role "Support" {
    print("Trying to access secure vault...");
    // Attempting to print protected assets as Support actor triggers warnings
}
`
  },
  {
    id: 'post-quantum',
    title: 'Post-Quantum Key Encapsulation',
    category: 'Post-Quantum',
    description: 'Uses NIST post-quantum cryptographic primitives (ML-KEM/Kyber for secure agreements, ML-DSA/Dilithium for signatures) built natively into standard types.',
    code: `// Declare PQ-Safe session keys using native compiler primitives
quantum_secure<ml_kem> string ephemeralKeyAgreement = "PQ_Shared_Secret_0x59FA0B1C";
quantum_secure<ml_dsa> string dilutionSignature = "PQ_Dilithium_Device_Anchor";

// Run compliance audit block
audit("Post-Quantum Tunnel Initialization initiated") {
    print("Binding Post-Quantum Ephemeral Session Link:");
    print(ephemeralKeyAgreement);
    print("Dilithium Certificate Integrity: Secure");
}
`
  },
  {
    id: 'multi-auth',
    title: 'Multi-Party Signature Consent Door',
    category: 'Multi-Auth',
    description: 'Suspends execution on privileged statements until M-of-N keys have signed off in real-time. Prevents rogue single-actor breaches.',
    code: `string stateDetails = "Core database status: OFFLINE";
print(stateDetails);

// Privilege wall gating database boot routine
// Roster: Alice, Bob. Threshold: 2 approvals required.
gate [Alice, Bob] requires 2 approval {
    print("Signature checks matches threshold! Accessing decryption elements...");
    secure<chacha20_poly1305> string rootKeystore = "master_keystore_v1_0xDEADBEEF";
    print("Core database status online.");
}
`
  },
  {
    id: 'automated-audit',
    title: 'Compliant Access Sandbox',
    category: 'Automated Audit',
    description: 'Establishes isolated sandboxes at runtime to monitor network hooks, blocking egress leaks instantly with automated compliance ledgers.',
    code: `// Boot an isolated sandbox context
sandbox TransactionZone {
    allow network "payment-sec.internal";
    deny network "untrusted-endpoint.com";
    deny file_access "/etc/shadow";
}

print("Running secure ledger operations inside TransactionZone...");

// Try triggering a request to payment-sec.internal (Allowed)
// Try triggering a request to untrusted-endpoint.com (Blocked!)
`
  }
];
