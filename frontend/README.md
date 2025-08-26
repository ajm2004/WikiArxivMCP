# MCP Wiki-arXiv Frontend

A beautiful web interface for the MCP Wiki-arXiv server with Gemini AI integration.

## Features

🔬 **Intelligent Research Assistant**
- Search Wikipedia and arXiv simultaneously
- AI-powered synthesis using Google Gemini
- Beautiful, responsive web interface
- Real-time health monitoring

🚀 **Built With**
- **Frontend**: React + TypeScript + Vite
- **Backend**: Express + Node.js
- **AI**: Google Gemini Pro
- **MCP**: Model Context Protocol integration

## Quick Start

### 1. Install Dependencies

```bash
cd frontend
npm install
```

### 2. Set Up Gemini API (Optional)

Get your API key from [Google AI Studio](https://makersuite.google.com/app/apikey) and set:

```bash
# Windows PowerShell
$env:GEMINI_API_KEY="your-api-key-here"

# Windows CMD
set GEMINI_API_KEY=your-api-key-here

# Linux/Mac
export GEMINI_API_KEY="your-api-key-here"
```

### 3. Build the MCP Server

```bash
cd ..  # Back to root directory
npm run build
```

### 4. Start the Application

```bash
cd frontend
npm start
```

This will start:
- **Backend server** on http://localhost:3001 (API + MCP client)
- **Frontend dev server** on http://localhost:3000 (React app)

## Usage

1. **Open your browser** to http://localhost:3000
2. **Enter a research question** like "topological quantum computing"
3. **Get comprehensive results** from both Wikipedia and arXiv
4. **View AI synthesis** (if Gemini is configured)

## API Endpoints

The backend exposes these REST APIs:

- `GET /api/health` - Health check and status
- `POST /api/search` - Combined search (Wikipedia + arXiv + synthesis)
- `POST /api/search/wikipedia` - Wikipedia search only
- `POST /api/search/arxiv` - arXiv search only
- `POST /api/synthesize` - Gemini AI synthesis
- `GET /api/wikipedia/:title` - Get specific Wikipedia page
- `GET /api/arxiv/:id` - Get specific arXiv paper

## Architecture

```
Frontend (React)  →  Backend (Express)  →  MCP Server  →  APIs
     ↓                      ↓                           ↓
Web Interface         Gemini Integration        Wikipedia/arXiv
```

1. **React frontend** provides the user interface
2. **Express backend** acts as MCP client and integrates with Gemini
3. **MCP server** handles Wikipedia/arXiv API calls
4. **Gemini AI** synthesizes the results into coherent answers

## Configuration

### Environment Variables

- `GEMINI_API_KEY` - Google Gemini API key (optional, enables AI synthesis)
- `PORT` - Backend server port (default: 3001)

### Features Without Gemini

The app works perfectly without Gemini:
- ✅ Wikipedia search
- ✅ arXiv search  
- ✅ Source browsing
- ❌ AI synthesis (disabled)

## Development

### Run in Development Mode

```bash
# Frontend only (React dev server)
npm run dev

# Backend only (Express server)
npm run server

# Both together
npm start
```

### Build for Production

```bash
npm run build
npm run preview
```

## Example Queries

Try these research questions:

- "quantum computing algorithms"
- "machine learning neural networks"
- "topological insulators"
- "CRISPR gene editing"
- "renewable energy storage"
- "artificial intelligence ethics"

## Troubleshooting

### MCP Server Connection Issues

If you see "MCP Server: Disconnected":

1. Make sure the main MCP server is built: `npm run build` (in root directory)
2. Check that the server path is correct in `server/index.js`
3. Restart the frontend: `npm start`

### Gemini Not Working

1. Verify your API key is set: `echo $GEMINI_API_KEY`
2. Check the API key is valid at [Google AI Studio](https://makersuite.google.com/)
3. Restart the backend server

### No Search Results

1. Check internet connectivity
2. Verify Wikipedia/arXiv APIs are accessible
3. Try different search terms

## License

MIT - See the main project LICENSE file.
