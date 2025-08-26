# MCP Wiki-arXiv Server Examples

This document provides examples of how to use the MCP Wiki-arXiv server.

## Running the Server

Start the server in stdio mode (for MCP client integration):

```bash
npm start
```

## Example Tool Calls

### Search Wikipedia

**Tool:** `search_wikipedia`

**Input:**
```json
{
  "query": "topological quantum computing"
}
```

**Expected Output:**
```json
[
  {
    "title": "Topological quantum computer",
    "description": "A topological quantum computer is a theoretical quantum computer that employs...",
    "url": "https://en.wikipedia.org/wiki/Topological_quantum_computer"
  },
  {
    "title": "Quantum computing",
    "description": "Quantum computing is a type of computation that harnesses the collective properties...",
    "url": "https://en.wikipedia.org/wiki/Quantum_computing"
  }
]
```

### Search arXiv

**Tool:** `search_arxiv`

**Input:**
```json
{
  "query": "topological qubit",
  "max_results": 5
}
```

**Expected Output:**
```json
[
  {
    "id": "2306.00001",
    "title": "Topological Qubits in Quantum Computing",
    "authors": ["John Doe", "Jane Smith"],
    "summary": "We present a comprehensive review of topological qubits...",
    "pdf": "https://arxiv.org/pdf/2306.00001.pdf"
  }
]
```

## Example Resource Requests

### Wikipedia Page Resource

**URI:** `wikipedia:/page/Quantum_computing`

**Expected Output:**
```json
{
  "title": "Quantum computing",
  "extract": "Quantum computing is a type of computation that harnesses the collective properties of quantum states...",
  "url": "https://en.wikipedia.org/wiki/Quantum_computing"
}
```

### arXiv Paper Resource

**URI:** `arxiv:/id/2306.00001`

**Expected Output:**
```json
{
  "id": "2306.00001",
  "title": "Topological Qubits in Quantum Computing",
  "authors": ["John Doe", "Jane Smith"],
  "summary": "We present a comprehensive review of topological qubits...",
  "pdf": "https://arxiv.org/pdf/2306.00001.pdf"
}
```

## Integration with MCP Clients

This server is designed to work with any MCP-compatible client. Here's how a typical interaction would work:

1. **Client Discovery**: The client calls `tools/list` to discover available tools
2. **Tool Execution**: Client calls tools like `search_wikipedia` with user queries  
3. **Resource Access**: Client can fetch specific resources using the URI patterns
4. **Data Synthesis**: Client feeds the results to an LLM (like Gemini) for synthesis

## Configuration

You can configure the server using environment variables:

```bash
# Custom user agent
export HTTP_USER_AGENT="my-app/1.0 (+https://myapp.com)"

# Request timeout (milliseconds)
export HTTP_TIMEOUT_MS=15000

# Cache settings
export CACHE_SIZE=2000
export CACHE_TTL_SECONDS=900
```

## Error Handling

The server handles various error scenarios:

- **Network errors**: Automatic retry with exponential backoff
- **Rate limiting**: Respects API rate limits from Wikipedia and arXiv
- **Invalid input**: Schema validation with descriptive error messages
- **Upstream failures**: Graceful handling of API unavailability

## Rate Limiting and Caching

- Built-in LRU cache reduces API calls and improves response times
- Respects Wikipedia and arXiv API guidelines
- Automatic retry logic for transient failures
- Custom User-Agent to identify requests

## Development and Testing

Run in development mode with auto-rebuild:

```bash
npm run dev
```

Run basic tests:

```bash
npm test
```

Clean build artifacts:

```bash
npm run clean
```
