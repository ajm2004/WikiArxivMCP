import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// MCP Client class to test the actual MCP communication
class MCPClient {
  constructor() {
    this.mcpProcess = null;
    this.requestId = 1;
  }

  async start() {
    const mcpServerPath = path.join(__dirname, '../dist/index.js');
    
    this.mcpProcess = spawn('node', [mcpServerPath], {
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: path.join(__dirname, '..')
    });

    // Wait for server to be ready
    await new Promise((resolve) => {
      this.mcpProcess.stderr.on('data', (data) => {
        if (data.toString().includes('MCP Wiki-arXiv server running')) {
          resolve();
        }
      });
    });
  }

  async sendRequest(method, params = {}) {
    if (!this.mcpProcess) {
      throw new Error('MCP process not started');
    }

    const request = {
      jsonrpc: '2.0',
      id: this.requestId++,
      method,
      params
    };

    return new Promise((resolve, reject) => {
      let responseData = '';
      
      const timeout = setTimeout(() => {
        reject(new Error('Request timeout'));
      }, 30000);

      const onData = (data) => {
        responseData += data.toString();
        
        try {
          const response = JSON.parse(responseData);
          clearTimeout(timeout);
          this.mcpProcess.stdout.off('data', onData);
          
          if (response.error) {
            reject(new Error(response.error.message || 'MCP Error'));
          } else {
            resolve(response.result);
          }
        } catch (e) {
          // Not complete JSON yet, keep listening
        }
      };

      this.mcpProcess.stdout.on('data', onData);
      this.mcpProcess.stdin.write(JSON.stringify(request) + '\n');
    });
  }

  async searchWikipedia(query) {
    return await this.sendRequest('tools/call', {
      name: 'search_wikipedia',
      arguments: { query }
    });
  }

  async searchArxiv(query, maxResults = 5) {
    return await this.sendRequest('tools/call', {
      name: 'search_arxiv',
      arguments: { query, max_results: maxResults }
    });
  }

  stop() {
    if (this.mcpProcess) {
      this.mcpProcess.kill();
      this.mcpProcess = null;
    }
  }
}

async function testMCP() {
  console.log('🔍 Testing MCP server communication...');
  
  const mcpClient = new MCPClient();
  
  try {
    await mcpClient.start();
    console.log('✅ MCP server started');
    
    const query = 'quantum computing';
    
    console.log('\n=== Testing Wikipedia through MCP ===');
    const wikiResult = await mcpClient.searchWikipedia(query);
    const wikiData = JSON.parse(wikiResult.content[0].text);
    console.log(`Found ${wikiData.length} Wikipedia results:`);
    wikiData.forEach((result, index) => {
      console.log(`${index + 1}. ${result.title}`);
    });
    
    console.log('\n=== Testing ArXiv through MCP ===');
    const arxivResult = await mcpClient.searchArxiv(query, 5);
    const arxivData = JSON.parse(arxivResult.content[0].text);
    console.log(`Found ${arxivData.length} ArXiv results:`);
    arxivData.forEach((result, index) => {
      console.log(`${index + 1}. ${result.title} (ID: ${result.id})`);
    });
    
    // Check for issues
    console.log('\n=== Analysis ===');
    if (wikiData.length === arxivData.length) {
      console.log(`⚠️  Same count: ${wikiData.length} results each`);
    } else {
      console.log(`✅ Different counts: Wiki ${wikiData.length}, ArXiv ${arxivData.length}`);
    }
    
    // Check for identical objects
    const wikiJson = JSON.stringify(wikiData);
    const arxivJson = JSON.stringify(arxivData);
    if (wikiJson === arxivJson) {
      console.log('❌ CRITICAL: Results are identical JSON objects!');
    } else {
      console.log('✅ Results are different objects');
    }
    
  } catch (error) {
    console.error('❌ MCP test failed:', error);
  } finally {
    mcpClient.stop();
  }
}

testMCP();
