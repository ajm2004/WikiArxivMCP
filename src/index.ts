#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ErrorCode,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';

import { HttpClient } from './http-client.js';
import { WikipediaService } from './wikipedia-service.js';
import { ArxivService } from './arxiv-service.js';
import { CacheService } from './cache-service.js';
import {
  SearchWikipediaInputSchema,
  SearchArxivInputSchema,
  WikipediaResourcePathSchema,
  ArxivResourcePathSchema,
} from './schemas.js';

export class WikiArxivServer {
  private server: Server;
  private httpClient: HttpClient;
  private wikipediaService: WikipediaService;
  private arxivService: ArxivService;
  private cache: CacheService;

  constructor() {
    this.server = new Server(
      {
        name: 'mcp-wiki-arxiv',
        version: '0.1.0',
      },
      {
        capabilities: {
          tools: {},
          resources: {},
        },
      }
    );

    // Initialize services
    this.httpClient = new HttpClient();
    this.wikipediaService = new WikipediaService(this.httpClient);
    this.arxivService = new ArxivService(this.httpClient);
    
    const cacheSize = parseInt(process.env['CACHE_SIZE'] || '1000', 10);
    const cacheTtl = parseInt(process.env['CACHE_TTL_SECONDS'] || '600', 10);
    this.cache = new CacheService(cacheSize, cacheTtl);

    this.setupHandlers();
  }

  private setupHandlers(): void {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: 'search_wikipedia',
          description: 'Search Wikipedia titles and return titles + descriptions + URLs.',
          inputSchema: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Search query for Wikipedia',
                minLength: 1,
                maxLength: 500,
              },
            },
            required: ['query'],
          },
        },
        {
          name: 'search_arxiv',
          description: 'Search arXiv and return papers with id, title, authors, abstract, pdf URL (if available).',
          inputSchema: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Search query for arXiv',
                minLength: 1,
                maxLength: 500,
              },
              max_results: {
                type: 'integer',
                description: 'Maximum number of results to return',
                minimum: 1,
                maximum: 20,
                default: 10,
              },
            },
            required: ['query'],
          },
        },
      ],
    }));

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case 'search_wikipedia':
            return await this.handleSearchWikipedia(args);
          case 'search_arxiv':
            return await this.handleSearchArxiv(args);
          default:
            throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
        }
      } catch (error) {
        if (error instanceof McpError) {
          throw error;
        }
        
        console.error(`Tool ${name} error:`, error);
        throw new McpError(
          ErrorCode.InternalError,
          `Tool execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
      }
    });

    // List available resources
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => ({
      resources: [
        {
          uri: 'wikipedia:/page/{title}',
          name: 'Wikipedia Page',
          description: 'Fetch a Wikipedia page summary by title',
          mimeType: 'application/json',
        },
        {
          uri: 'arxiv:/id/{id}',
          name: 'arXiv Paper',
          description: 'Fetch an arXiv paper by id (metadata + abstract)',
          mimeType: 'application/json',
        },
      ],
    }));

    // Handle resource reads
    this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      const { uri } = request.params;

      try {
        if (uri.startsWith('wikipedia:/page/')) {
          const title = uri.replace('wikipedia:/page/', '');
          return await this.handleWikipediaResource(title);
        } else if (uri.startsWith('arxiv:/id/')) {
          const id = uri.replace('arxiv:/id/', '');
          return await this.handleArxivResource(id);
        } else {
          throw new McpError(ErrorCode.InvalidRequest, `Unsupported resource URI: ${uri}`);
        }
      } catch (error) {
        if (error instanceof McpError) {
          throw error;
        }
        
        console.error(`Resource ${uri} error:`, error);
        throw new McpError(
          ErrorCode.InternalError,
          `Resource fetch failed: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
      }
    });
  }

  private async handleSearchWikipedia(args: any) {
    const input = SearchWikipediaInputSchema.parse(args);
    const cacheKey = CacheService.createKey('wikipedia-search', input.query);

    // Check cache first
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return { content: [{ type: 'text', text: JSON.stringify(cached, null, 2) }] };
    }

    const results = await this.wikipediaService.searchTitles(input.query);
    this.cache.set(cacheKey, results);

    return {
      content: [{ type: 'text', text: JSON.stringify(results, null, 2) }],
    };
  }

  private async handleSearchArxiv(args: any) {
    const input = SearchArxivInputSchema.parse(args);
    const cacheKey = CacheService.createKey('arxiv-search', input.query, input.max_results.toString());

    // Check cache first
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return { content: [{ type: 'text', text: JSON.stringify(cached, null, 2) }] };
    }

    const results = await this.arxivService.searchPapers(input.query, input.max_results);
    this.cache.set(cacheKey, results);

    return {
      content: [{ type: 'text', text: JSON.stringify(results, null, 2) }],
    };
  }

  private async handleWikipediaResource(title: string) {
    const input = WikipediaResourcePathSchema.parse({ title });
    const cacheKey = CacheService.createKey('wikipedia-page', input.title);

    // Check cache first
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return { contents: [{ uri: `wikipedia:/page/${title}`, mimeType: 'application/json', text: JSON.stringify(cached, null, 2) }] };
    }

    const page = await this.wikipediaService.getPageSummary(input.title);
    this.cache.set(cacheKey, page);

    return {
      contents: [
        {
          uri: `wikipedia:/page/${title}`,
          mimeType: 'application/json',
          text: JSON.stringify(page, null, 2),
        },
      ],
    };
  }

  private async handleArxivResource(id: string) {
    const input = ArxivResourcePathSchema.parse({ id });
    const cacheKey = CacheService.createKey('arxiv-paper', input.id);

    // Check cache first
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return { contents: [{ uri: `arxiv:/id/${id}`, mimeType: 'application/json', text: JSON.stringify(cached, null, 2) }] };
    }

    const paper = await this.arxivService.getPaperById(input.id);
    this.cache.set(cacheKey, paper);

    return {
      contents: [
        {
          uri: `arxiv:/id/${id}`,
          mimeType: 'application/json',
          text: JSON.stringify(paper, null, 2),
        },
      ],
    };
  }

  async run(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('MCP Wiki-arXiv server running on stdio');
  }
}

// Start the server
const server = new WikiArxivServer();
server.run().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});
