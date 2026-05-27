/**
 * The four MCP tools. v0 stubs that return placeholder responses;
 * the real chain plumbing (via `@ligate-labs/sdk`) lands in the
 * follow-up that closes chain#23 properly.
 *
 * Each tool exposes a JSON-schema-style `inputSchema` so MCP clients
 * can drive argument completion / validation before dispatch. The
 * envelope returned from `dispatchTool` is the MCP `CallToolResult`
 * shape (a `content` array of typed blocks).
 */

import { z } from 'zod'

import type { CallToolResult, Tool } from '@modelcontextprotocol/sdk/types.js'

// ──────────────────────────────────────────────────────────────────────
// Tool argument schemas. Validated at dispatch time; bad args return
// an `isError: true` result rather than throwing, so the MCP client
// can surface the error to the model and let it retry.
// ──────────────────────────────────────────────────────────────────────

const RecordArgs = z.object({
  schema_id: z.string().describe('Bech32m schema id (`lsc1...`) the attestation conforms to.'),
  payload: z
    .record(z.unknown())
    .describe('Free-shaped JSON payload to attest. SHA-256 hashed + signed.'),
})

const VerifyArgs = z.object({
  attestation_id: z.string().describe('Bech32m attestation id (`lat1...`) returned by `record`.'),
})

const QueryArgs = z.object({
  schema_id: z.string().optional().describe('Filter to a single schema (`lsc1...`).'),
  agent: z.string().optional().describe('Filter to a single agent (`lig1...`).'),
  since: z.string().datetime().optional().describe('ISO-8601 lower bound on `submitted_at`.'),
  until: z.string().datetime().optional().describe('ISO-8601 upper bound on `submitted_at`.'),
  limit: z.number().int().positive().max(100).default(20),
})

// `schemas` takes no args; declared as an empty object for symmetry
// with the others (and so the MCP `inputSchema` is non-null).
const SchemasArgs = z.object({})

// ──────────────────────────────────────────────────────────────────────
// Tool catalogue (the `tools/list` response). Each entry's
// `inputSchema` is the JSON-schema equivalent of the zod schema above.
// ──────────────────────────────────────────────────────────────────────

export const tools: Tool[] = [
  {
    name: 'record',
    description:
      'Submit an attestation to the Ligate Chain. Returns the canonical `lat1...` attestation id once the chain accepts the tx. Requires `LIGATE_AGENT_KEY` env var to be set (hex-encoded ed25519 private key); without it, this tool errors with a clear "read-only mode" message.',
    inputSchema: {
      type: 'object',
      properties: {
        schema_id: {
          type: 'string',
          description: 'Bech32m schema id (`lsc1...`) the attestation conforms to.',
        },
        payload: {
          type: 'object',
          description: 'Free-shaped JSON payload to attest. SHA-256 hashed + signed.',
        },
      },
      required: ['schema_id', 'payload'],
    },
  },
  {
    name: 'verify',
    description:
      'Look up an attestation by id. Returns the payload, submitter address, schema id, and signature-validation status. Read-only.',
    inputSchema: {
      type: 'object',
      properties: {
        attestation_id: {
          type: 'string',
          description: 'Bech32m attestation id (`lat1...`) returned by `record`.',
        },
      },
      required: ['attestation_id'],
    },
  },
  {
    name: 'query',
    description:
      'List attestations matching a filter. Reads through the indexer (`api.ligate.io`), not the chain directly. Supports filtering by schema, agent, time range. Default limit 20, max 100.',
    inputSchema: {
      type: 'object',
      properties: {
        schema_id: { type: 'string', description: 'Filter to a single schema (`lsc1...`).' },
        agent: { type: 'string', description: 'Filter to a single agent (`lig1...`).' },
        since: {
          type: 'string',
          format: 'date-time',
          description: 'ISO-8601 lower bound on `submitted_at`.',
        },
        until: {
          type: 'string',
          format: 'date-time',
          description: 'ISO-8601 upper bound on `submitted_at`.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 20,
        },
      },
    },
  },
  {
    name: 'schemas',
    description:
      'List every schema registered on the chain. Returns id, name, JSON-schema body, attestor-set, and registration timestamp. Read-only.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
]

// ──────────────────────────────────────────────────────────────────────
// Dispatch. Each tool stub returns a placeholder object; the real
// implementation lives in a future PR that wraps `@ligate-labs/sdk`.
// ──────────────────────────────────────────────────────────────────────

export async function dispatchTool(
  name: string,
  args: Record<string, unknown>,
): Promise<CallToolResult> {
  try {
    switch (name) {
      case 'record': {
        const parsed = RecordArgs.parse(args)
        return ok({
          status: 'stub',
          message:
            'record() is a v0 stub. Real implementation lands when `@ligate-labs/sdk` exposes the high-level attestation submit surface (tracked in chain#23).',
          would_submit: parsed,
        })
      }
      case 'verify': {
        const parsed = VerifyArgs.parse(args)
        return ok({
          status: 'stub',
          message:
            'verify() is a v0 stub. Real implementation will GET /v1/modules/attestation/attestations/{id} on the chain RPC.',
          would_lookup: parsed.attestation_id,
        })
      }
      case 'query': {
        const parsed = QueryArgs.parse(args)
        return ok({
          status: 'stub',
          message:
            'query() is a v0 stub. Real implementation will call the indexer at LIGATE_API/v1/attestations with the filter.',
          would_filter: parsed,
        })
      }
      case 'schemas': {
        SchemasArgs.parse(args)
        return ok({
          status: 'stub',
          message:
            'schemas() is a v0 stub. Real implementation will GET /v1/modules/attestation/state/schemas on the chain RPC.',
        })
      }
      default:
        return errResponse(`Unknown tool: ${name}`)
    }
  } catch (e) {
    if (e instanceof z.ZodError) {
      return errResponse(
        `Invalid arguments for ${name}: ${e.errors.map((e) => e.message).join('; ')}`,
      )
    }
    return errResponse(`Tool ${name} failed: ${e instanceof Error ? e.message : String(e)}`)
  }
}

function ok(payload: unknown): CallToolResult {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(payload, null, 2),
      },
    ],
  }
}

function errResponse(message: string): CallToolResult {
  return {
    isError: true,
    content: [
      {
        type: 'text',
        text: message,
      },
    ],
  }
}
