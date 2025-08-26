#!/usr/bin/env node

// Simple test to verify the MCP server can start
import { WikiArxivServer } from './index.js';

console.log('Testing MCP server startup...');

try {
  new WikiArxivServer();
  console.log('✓ Server created successfully');
  console.log('✓ MCP Wiki-arXiv server is ready');
  console.log('');
  console.log('To run the server with an MCP client:');
  console.log('  npm start');
  console.log('');
  console.log('Available tools:');
  console.log('  - search_wikipedia');
  console.log('  - search_arxiv');
  console.log('');
  console.log('Available resources:');
  console.log('  - wikipedia:/page/{title}');
  console.log('  - arxiv:/id/{id}');
} catch (error) {
  console.error('❌ Server startup failed:', error);
  process.exit(1);
}
