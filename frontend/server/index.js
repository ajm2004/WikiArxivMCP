import express from 'express';
import cors from 'cors';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize Gemini (requires API key)
let genAI = null;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (GEMINI_API_KEY) {
  genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
} else {
  console.warn('GEMINI_API_KEY not found. Gemini features will be disabled.');
}

// MCP Client class to communicate with our MCP server
class MCPClient {
  constructor() {
    this.mcpProcess = null;
    this.requestId = 1;
  }

  async start() {
    const mcpServerPath = path.join(__dirname, '../../dist/index.js');
    
    console.log('🚀 Starting MCP server at:', mcpServerPath);
    
    this.mcpProcess = spawn('node', [mcpServerPath], {
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: path.join(__dirname, '../..')
    });

    // Log MCP process output for debugging
    this.mcpProcess.stdout.on('data', (data) => {
      const output = data.toString().trim();
      if (output && !output.includes('"jsonrpc"')) {
        console.log('📤 MCP stdout:', output);
      }
    });

    this.mcpProcess.stderr.on('data', (data) => {
      console.log('📥 MCP stderr:', data.toString().trim());
    });

    this.mcpProcess.on('error', (error) => {
      console.error('🚨 MCP process error:', error);
    });

    this.mcpProcess.on('exit', (code, signal) => {
      console.log('🚪 MCP process exited with code:', code, 'signal:', signal);
      this.mcpProcess = null;
    });

    // Wait for server to be ready
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        console.warn('⚠️ MCP server startup timeout - proceeding anyway');
        resolve(); // Don't reject, just continue
      }, 10000);

      const onStderr = (data) => {
        const message = data.toString();
        if (message.includes('MCP Wiki-arXiv server running')) {
          console.log('✅ MCP server is ready');
          clearTimeout(timeout);
          this.mcpProcess.stderr.off('data', onStderr);
          resolve();
        }
      };

      this.mcpProcess.stderr.on('data', onStderr);
      
      // Also resolve if the process exits unexpectedly
      this.mcpProcess.on('exit', () => {
        clearTimeout(timeout);
        this.mcpProcess.stderr.off('data', onStderr);
        console.warn('⚠️ MCP process exited during startup');
        resolve();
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

    console.log('🔄 Sending MCP request:', JSON.stringify(request));

    return new Promise((resolve, reject) => {
      let responseBuffer = '';
      let responseReceived = false;
      
      const timeout = setTimeout(() => {
        if (!responseReceived) {
          console.error('⏰ MCP request timeout for:', method);
          this.mcpProcess.stdout.off('data', onData);
          reject(new Error('Request timeout'));
        }
      }, 30000);

      const onData = (data) => {
        if (responseReceived) return;
        
        const chunk = data.toString();
        responseBuffer += chunk;
        
        // Look for complete JSON lines
        const lines = responseBuffer.split('\n');
        
        for (let i = 0; i < lines.length - 1; i++) {
          const line = lines[i].trim();
          if (!line) continue;
          
          try {
            const response = JSON.parse(line);
            
            // Check if this is the response we're waiting for
            if (response.id === request.id) {
              responseReceived = true;
              clearTimeout(timeout);
              this.mcpProcess.stdout.off('data', onData);
              
              console.log('✅ MCP response received:', JSON.stringify(response));
              
              if (response.error) {
                console.error('❌ MCP error response:', response.error);
                reject(new Error(response.error.message || 'MCP Error'));
              } else {
                resolve(response.result);
              }
              return;
            }
          } catch (e) {
            // Line is not complete JSON yet, continue
            console.log('⏳ Waiting for complete JSON line...');
          }
        }
        
        // Keep the last incomplete line in the buffer
        responseBuffer = lines[lines.length - 1];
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

  async getWikipediaPage(title) {
    return await this.sendRequest('resources/read', {
      uri: `wikipedia:/page/${encodeURIComponent(title)}`
    });
  }

  async getArxivPaper(id) {
    return await this.sendRequest('resources/read', {
      uri: `arxiv:/id/${id}`
    });
  }

  stop() {
    if (this.mcpProcess) {
      this.mcpProcess.kill();
      this.mcpProcess = null;
    }
  }
}

// Global MCP client instance
const mcpClient = new MCPClient();

// Start MCP server on startup
mcpClient.start().catch(error => {
  console.error('❌ Failed to start MCP server:', error);
  console.log('🔄 Server will continue without MCP functionality');
});

// API Routes

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    geminiEnabled: !!genAI,
    mcpConnected: !!mcpClient.mcpProcess && !mcpClient.mcpProcess.killed,
    mcpStatus: mcpClient.mcpProcess ? 'running' : 'stopped'
  });
});

// Test MCP connection
app.post('/api/test-mcp', async (req, res) => {
  try {
    const { query = 'test' } = req.body;
    
    if (!mcpClient.mcpProcess) {
      return res.status(503).json({ error: 'MCP server not running' });
    }

    console.log('🧪 Testing MCP connection with query:', query);
    
    const wikiResult = await mcpClient.searchWikipedia(query);
    
    res.json({
      success: true,
      mcpWorking: true,
      testQuery: query,
      wikiResult: wikiResult
    });
  } catch (error) {
    console.error('MCP test failed:', error);
    res.status(500).json({ 
      success: false,
      mcpWorking: false,
      error: error.message 
    });
  }
});

// Search Wikipedia
app.post('/api/search/wikipedia', async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) {
      return res.status(400).json({ error: 'Query is required' });
    }

    const results = await mcpClient.searchWikipedia(query);
    res.json(results);
  } catch (error) {
    console.error('Wikipedia search error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Search arXiv
app.post('/api/search/arxiv', async (req, res) => {
  try {
    const { query, maxResults = 5 } = req.body;
    if (!query) {
      return res.status(400).json({ error: 'Query is required' });
    }

    const results = await mcpClient.searchArxiv(query, maxResults);
    res.json(results);
  } catch (error) {
    console.error('arXiv search error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get Wikipedia page
app.get('/api/wikipedia/:title', async (req, res) => {
  try {
    const { title } = req.params;
    const result = await mcpClient.getWikipediaPage(title);
    res.json(result);
  } catch (error) {
    console.error('Wikipedia page fetch error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get arXiv paper
app.get('/api/arxiv/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await mcpClient.getArxivPaper(id);
    res.json(result);
  } catch (error) {
    console.error('arXiv paper fetch error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Gemini synthesis endpoint
app.post('/api/synthesize', async (req, res) => {
  try {
    if (!genAI) {
      return res.status(503).json({ 
        error: 'Gemini API not configured. Please set GEMINI_API_KEY environment variable.' 
      });
    }

    const { query, wikipediaData = [], arxivData = [] } = req.body;
    
    if (!query) {
      return res.status(400).json({ error: 'Query is required' });
    }

    // Prepare context for Gemini
    let context = `User question: "${query}"\n\n`;
    
    if (wikipediaData.length > 0) {
      context += "Wikipedia sources:\n";
      wikipediaData.forEach((item, index) => {
        context += `${index + 1}. ${item.title}\n`;
        context += `   Description: ${item.description || item.extract || 'No description'}\n`;
        context += `   URL: ${item.url}\n\n`;
      });
    }
    
    if (arxivData.length > 0) {
      context += "Research papers from arXiv:\n";
      arxivData.forEach((paper, index) => {
        context += `${index + 1}. ${paper.title}\n`;
        context += `   Authors: ${paper.authors ? paper.authors.join(', ') : 'Unknown'}\n`;
        context += `   Summary: ${paper.summary}\n`;
        if (paper.pdf) context += `   PDF: ${paper.pdf}\n`;
        context += `\n`;
      });
    }

    const prompt = `${context}

Please provide a comprehensive answer to the user's question based on the sources above. Include:
1. A clear, well-structured response
2. Citations to the specific sources used
3. URLs where the user can find more information
4. If applicable, mention any relevant research papers

Make the response informative but accessible.`;

    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-pro' });
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    res.json({ 
      synthesis: text,
      sources: {
        wikipedia: wikipediaData,
        arxiv: arxivData
      }
    });
  } catch (error) {
    console.error('Gemini synthesis error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Test endpoint that bypasses MCP for debugging
app.post('/api/test-search', async (req, res) => {
  try {
    const { query } = req.body;
    
    if (!query) {
      return res.status(400).json({ error: 'Query is required' });
    }

    console.log(`🧪 Direct test search for: "${query}"`);

    // Import services directly for testing
    const { HttpClient } = await import('../../dist/http-client.js');
    const { WikipediaService } = await import('../../dist/wikipedia-service.js');
    const { ArxivService } = await import('../../dist/arxiv-service.js');

    const httpClient = new HttpClient();
    const wikiService = new WikipediaService(httpClient);
    const arxivService = new ArxivService(httpClient);

    const [wikiResults, arxivResults] = await Promise.allSettled([
      wikiService.searchTitles(query),
      arxivService.searchPapers(query, 5)
    ]);

    const wikipediaData = wikiResults.status === 'fulfilled' ? wikiResults.value : [];
    const arxivData = arxivResults.status === 'fulfilled' ? arxivResults.value : [];

    console.log(`🧪 Direct test results: Wikipedia ${wikipediaData.length}, ArXiv ${arxivData.length}`);

    res.json({
      query,
      wikipedia: wikipediaData,
      arxiv: arxivData,
      method: 'direct',
    });
  } catch (error) {
    console.error('Direct test search error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Comprehensive search endpoint that combines everything
app.post('/api/search', async (req, res) => {
  try {
    const { query, useGemini = true, filters = {} } = req.body;
    
    if (!query) {
      return res.status(400).json({ error: 'Query is required' });
    }

    console.log(`🔍 Searching for: "${query}"`);

    // Search both Wikipedia and arXiv in parallel with different result counts
    const wikipediaLimit = filters.resultLimit || 8; // Default 8 for Wikipedia
    const arxivLimit = Math.max(3, Math.min(filters.resultLimit || 5, 10)); // ArXiv between 3-10, default 5
    
    console.log(`📊 Limits: Wikipedia ${wikipediaLimit}, ArXiv ${arxivLimit}`);

    // Use MCP client for search calls
    const [wikipediaResults, arxivResults] = await Promise.allSettled([
      mcpClient.searchWikipedia(query),
      mcpClient.searchArxiv(query, arxivLimit)
    ]);

    let wikipediaData = [];
    let arxivData = [];

    // Parse MCP responses
    if (wikipediaResults.status === 'fulfilled' && wikipediaResults.value?.content?.[0]?.text) {
      try {
        wikipediaData = JSON.parse(wikipediaResults.value.content[0].text);
      } catch (e) {
        console.error('Failed to parse Wikipedia MCP response:', e);
        wikipediaData = [];
      }
    } else {
      console.warn('Wikipedia MCP search failed:', wikipediaResults.reason?.message || 'Unknown error');
    }

    if (arxivResults.status === 'fulfilled' && arxivResults.value?.content?.[0]?.text) {
      try {
        arxivData = JSON.parse(arxivResults.value.content[0].text);
      } catch (e) {
        console.error('Failed to parse ArXiv MCP response:', e);
        arxivData = [];
      }
    } else {
      console.warn('ArXiv MCP search failed:', arxivResults.reason?.message || 'Unknown error');
    }

    // Fallback to direct service calls if MCP failed for both
    if (wikipediaData.length === 0 && arxivData.length === 0) {
      console.log('🔄 MCP failed for both services, falling back to direct calls...');
      
      try {
        const { HttpClient } = await import('../../dist/http-client.js');
        const { WikipediaService } = await import('../../dist/wikipedia-service.js');
        const { ArxivService } = await import('../../dist/arxiv-service.js');

        const httpClient = new HttpClient();
        const wikiService = new WikipediaService(httpClient);
        const arxivService = new ArxivService(httpClient);

        const [fallbackWiki, fallbackArxiv] = await Promise.allSettled([
          wikiService.searchTitles(query),
          arxivService.searchPapers(query, arxivLimit)
        ]);

        if (fallbackWiki.status === 'fulfilled') {
          wikipediaData = fallbackWiki.value;
          console.log('✅ Wikipedia fallback successful');
        }
        
        if (fallbackArxiv.status === 'fulfilled') {
          arxivData = fallbackArxiv.value;
          console.log('✅ ArXiv fallback successful');
        }
      } catch (fallbackError) {
        console.error('❌ Fallback also failed:', fallbackError);
      }
    }

    console.log(`📈 Raw Results: Wikipedia ${wikipediaData.length}, ArXiv ${arxivData.length}`);

    // Deduplicate by title (case-insensitive) but keep them from their respective sources
    const wikiTitles = new Set(wikipediaData.map(item => item.title?.toLowerCase() || ''));
    const duplicateTitles = [];
    
    // Mark ArXiv papers that have similar titles to Wikipedia pages
    arxivData = arxivData.map(paper => {
      const lowerTitle = paper.title?.toLowerCase() || '';
      if (wikiTitles.has(lowerTitle)) {
        duplicateTitles.push(lowerTitle);
        return {
          ...paper,
          title: `${paper.title} [ArXiv Paper]`, // Distinguish ArXiv papers
          _isDuplicate: true
        };
      }
      return paper;
    });

    // Mark Wikipedia pages that have similar titles to ArXiv papers  
    wikipediaData = wikipediaData.map(page => {
      const lowerTitle = page.title?.toLowerCase() || '';
      if (duplicateTitles.includes(lowerTitle)) {
        return {
          ...page,
          title: `${page.title} [Wikipedia]`, // Distinguish Wikipedia pages
          _isDuplicate: true
        };
      }
      return page;
    });

    console.log(`📈 Final Results: Wikipedia ${wikipediaData.length}, ArXiv ${arxivData.length}`);

    // Validate that results are actually different
    if (wikipediaData.length === arxivData.length && wikipediaData.length > 0) {
      console.warn(`⚠️  Same result count detected: ${wikipediaData.length}`);
    }
    
    if (duplicateTitles.length > 0) {
      console.warn(`⚠️  Found ${duplicateTitles.length} similar titles (now distinguished):`, duplicateTitles);
    }

    let synthesis = null;
    
    if (useGemini && genAI) {
      try {
        console.log('🤖 Generating synthesis with Gemini...');
        
        // Prepare context for Gemini
        let context = `User question: "${query}"\n\n`;
        
        if (wikipediaData.length > 0) {
          context += "Wikipedia sources:\n";
          wikipediaData.forEach((item, index) => {
            context += `${index + 1}. ${item.title}\n`;
            context += `   Description: ${item.description || item.extract || 'No description'}\n`;
            context += `   URL: ${item.url}\n\n`;
          });
        }
        
        if (arxivData.length > 0) {
          context += "Research papers from arXiv:\n";
          arxivData.forEach((paper, index) => {
            context += `${index + 1}. ${paper.title}\n`;
            context += `   Authors: ${paper.authors ? paper.authors.join(', ') : 'Unknown'}\n`;
            context += `   Summary: ${paper.summary}\n`;
            if (paper.pdf) context += `   PDF: ${paper.pdf}\n`;
            context += `\n`;
          });
        }

        const prompt = `${context}

Please provide a comprehensive answer to the user's question based on the sources above. Include:
1. A clear, well-structured response
2. Citations to the specific sources used
3. URLs where the user can find more information
4. If applicable, mention any relevant research papers

Make the response informative but accessible.`;

        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-pro' });
        const result = await model.generateContent(prompt);
        const response = await result.response;
        synthesis = response.text();
        
        console.log('✅ Synthesis generated successfully');
      } catch (synthError) {
        console.warn('⚠️ Synthesis failed:', synthError);
      }
    }

    res.json({
      query,
      wikipedia: wikipediaData,
      arxiv: arxivData,
      synthesis,
      geminiEnabled: !!genAI
    });
  } catch (error) {
    console.error('Combined search error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('Shutting down server...');
  mcpClient.stop();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('Shutting down server...');
  mcpClient.stop();
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`🚀 Frontend server running on http://localhost:${PORT}`);
  console.log(`🤖 Gemini integration: ${genAI ? 'Enabled' : 'Disabled (set GEMINI_API_KEY)'}`);
});
