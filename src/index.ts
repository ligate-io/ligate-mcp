#!/usr/bin/env node
/**
 * Ligate MCP Server entrypoint.
 *
 * Speaks the Model Context Protocol over stdio so any MCP-aware
 * client (Claude Desktop, Cursor, LangGraph, OpenAI Agents SDK)
 * can plug into the Ligate Chain attestation surface in one line
 * of config. See README for the four-tool surface and the rationale.
 *
 * v0 scaffold: tools are stubs that return placeholder JSON. The
 * real wiring goes through `@ligate-labs/sdk` once the wrapper
 * surface stabilises (chain#23, blocked on ligate-js#TBD client
 * SDK feature work).
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'

import { tools, dispatchTool } from './tools.js'

const SERVER_NAME = 'ligate'
const SERVER_VERSION = '0.0.0'

const server = new Server(
  {
    name: SERVER_NAME,
    version: SERVER_VERSION,
  },
  {
    capabilities: {
      tools: {},
    },
  },
)

// Register the tool catalogue. Claude Desktop / Cursor / etc. read
// this list to populate their tool palette; the schemas drive the
// argument validation the client does before dispatching.
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools,
}))

// Dispatch a tool call. All four tools route through `dispatchTool`,
// which validates args, calls the right stub, and shapes the response
// per the MCP `CallToolResult` envelope.
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params
  return dispatchTool(name, args ?? {})
})

const transport = new StdioServerTransport()
await server.connect(transport)
