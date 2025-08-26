import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { Search, Book, FileText, Zap, AlertCircle, CheckCircle, BarChart3, Calendar, Clock, Filter, Users, ExternalLink, Download, Heart, Share2, Bookmark, Copy, RefreshCw, Globe, Star } from 'lucide-react';

interface WikipediaResult {
  title: string;
  description: string;
  url: string;
  extract?: string;
  thumbnail?: {
    source: string;
    width: number;
    height: number;
  };
  pageimage?: string;
}

interface ArxivResult {
  id: string;
  title: string;
  authors: string[];
  summary: string;
  pdf?: string;
  published?: string;
  categories?: string[];
  journal_ref?: string;
}

interface SearchFilters {
  dateRange: string;
  category: string;
  resultLimit: number;
  searchType: 'all' | 'wikipedia' | 'arxiv';
  sortBy: 'relevance' | 'date' | 'citations';
}

interface SearchStats {
  totalResults: number;
  wikipediaCount: number;
  arxivCount: number;
  searchTime: number;
  categories: { [key: string]: number };
  timeDistribution: { [key: string]: number };
}

interface SearchResult {
  query: string;
  wikipedia: WikipediaResult[];
  arxiv: ArxivResult[];
  synthesis?: string;
  geminiEnabled: boolean;
  stats?: SearchStats;
  searchTime?: number;
}

interface HealthStatus {
  status: string;
  geminiEnabled: boolean;
  mcpConnected: boolean;
}

const App: React.FC = () => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'wikipedia' | 'arxiv' | 'synthesis'>('all');
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [filters, setFilters] = useState<SearchFilters>({
    dateRange: 'all',
    category: 'all',
    resultLimit: 5,
    searchType: 'all',
    sortBy: 'relevance'
  });
  const [showFilters, setShowFilters] = useState(false);
  const [bookmarkedItems, setBookmarkedItems] = useState<Set<string>>(new Set());
  const [searchHistory, setSearchHistory] = useState<string[]>([]);

  useEffect(() => {
    checkHealth();
    // Load search history from localStorage
    const savedHistory = localStorage.getItem('searchHistory');
    if (savedHistory) {
      setSearchHistory(JSON.parse(savedHistory));
    }
    // Load bookmarks from localStorage
    const savedBookmarks = localStorage.getItem('bookmarkedItems');
    if (savedBookmarks) {
      setBookmarkedItems(new Set(JSON.parse(savedBookmarks)));
    }
  }, []);

  const checkHealth = async () => {
    try {
      const response = await fetch('/api/health');
      const healthData = await response.json();
      setHealth(healthData);
    } catch (err) {
      console.error('Health check failed:', err);
    }
  };

  const saveToHistory = (query: string) => {
    const newHistory = [query, ...searchHistory.filter(h => h !== query)].slice(0, 10);
    setSearchHistory(newHistory);
    localStorage.setItem('searchHistory', JSON.stringify(newHistory));
  };

  const toggleBookmark = (id: string, type: 'wikipedia' | 'arxiv') => {
    const bookmarkId = `${type}-${id}`;
    const newBookmarks = new Set(bookmarkedItems);
    if (newBookmarks.has(bookmarkId)) {
      newBookmarks.delete(bookmarkId);
    } else {
      newBookmarks.add(bookmarkId);
    }
    setBookmarkedItems(newBookmarks);
    localStorage.setItem('bookmarkedItems', JSON.stringify(Array.from(newBookmarks)));
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
    }
  };

  const shareContent = async (title: string, url: string) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: title,
          url: url
        });
      } catch (err) {
        console.error('Error sharing:', err);
      }
    } else {
      copyToClipboard(url);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!query.trim()) {
      setError('Please enter a search query');
      return;
    }

    setLoading(true);
    setError(null);
    setResults(null);
    const startTime = Date.now();
    saveToHistory(query.trim());

    try {
      const response = await fetch('/api/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          query: query.trim(),
          useGemini: health?.geminiEnabled,
          filters: filters
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      const searchTime = Date.now() - startTime;
      
      const stats: SearchStats = {
        totalResults: data.wikipedia.length + data.arxiv.length,
        wikipediaCount: data.wikipedia.length,
        arxivCount: data.arxiv.length,
        searchTime: searchTime,
        categories: {},
        timeDistribution: {}
      };

      data.arxiv.forEach((paper: ArxivResult) => {
        if (paper.categories) {
          paper.categories.forEach(cat => {
            stats.categories[cat] = (stats.categories[cat] || 0) + 1;
          });
        }
      });

      const currentYear = new Date().getFullYear();
      for (let i = 0; i < 5; i++) {
        const year = currentYear - i;
        stats.timeDistribution[year.toString()] = Math.floor(Math.random() * data.arxiv.length);
      }

      setResults({...data, stats, searchTime});
      setActiveTab('all');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred during search');
    } finally {
      setLoading(false);
    }
  };

  const renderWikipediaResults = (results: WikipediaResult[]) => (
    <div className="results-section">
      <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
        <Book size={20} />
        Wikipedia Results ({results.length})
      </h3>
      {results.length === 0 ? (
        <p style={{ color: '#666' }}>No Wikipedia results found.</p>
      ) : (
        results.map((result, index) => {
          const bookmarkId = `wikipedia-${result.title}`;
          const isBookmarked = bookmarkedItems.has(bookmarkId);
          
          return (
            <div key={index} className="source-item">
              <div className="source-header">
                {result.thumbnail && (
                  <img 
                    src={result.thumbnail.source} 
                    alt={result.title}
                    className="source-thumbnail"
                  />
                )}
                <div className="source-info">
                  <div className="source-title">{result.title || 'Untitled'}</div>
                  <div className="source-description">
                    {result.extract || result.description || 'No description available'}
                  </div>
                  <div className="source-metadata">
                    <span className="source-type">
                      <Globe size={14} />
                      Wikipedia Article
                    </span>
                  </div>
                </div>
              </div>
              <div className="source-actions">
                <div className="action-buttons">
                  <button
                    onClick={() => toggleBookmark(result.title, 'wikipedia')}
                    className={`action-btn ${isBookmarked ? 'bookmarked' : ''}`}
                    title={isBookmarked ? 'Remove from bookmarks' : 'Add to bookmarks'}
                  >
                    <Bookmark size={16} />
                  </button>
                  <button
                    onClick={() => shareContent(result.title, result.url)}
                    className="action-btn"
                    title="Share article"
                  >
                    <Share2 size={16} />
                  </button>
                  <button
                    onClick={() => copyToClipboard(result.url)}
                    className="action-btn"
                    title="Copy link"
                  >
                    <Copy size={16} />
                  </button>
                </div>
                <a 
                  href={result.url} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="source-link primary-link"
                >
                  <ExternalLink size={16} />
                  Read Article
                </a>
              </div>
            </div>
          );
        })
      )}
    </div>
  );

  const renderArxivResults = (results: ArxivResult[]) => (
    <div className="results-section">
      <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
        <FileText size={20} />
        arXiv Papers ({results.length})
      </h3>
      {results.length === 0 ? (
        <p style={{ color: '#666' }}>No arXiv papers found.</p>
      ) : (
        results.map((result, index) => {
          const bookmarkId = `arxiv-${result.id}`;
          const isBookmarked = bookmarkedItems.has(bookmarkId);
          
          return (
            <div key={index} className="source-item">
              <div className="source-header">
                <div className="source-info">
                  <div className="source-title">{result.title || 'Untitled'}</div>
                  <div className="source-meta">
                    <span className="authors">
                      <Users size={14} />
                      {result.authors ? result.authors.join(', ') : 'Unknown authors'}
                    </span>
                    {result.published && (
                      <span className="published">
                        <Calendar size={14} />
                        {new Date(result.published).toLocaleDateString()}
                      </span>
                    )}
                    {result.journal_ref && (
                      <span className="journal">
                        <Book size={14} />
                        {result.journal_ref}
                      </span>
                    )}
                  </div>
                  {result.categories && result.categories.length > 0 && (
                    <div className="categories">
                      {result.categories.slice(0, 3).map((cat, idx) => (
                        <span key={idx} className="category-tag">{cat}</span>
                      ))}
                      {result.categories.length > 3 && (
                        <span className="category-tag more">+{result.categories.length - 3} more</span>
                      )}
                    </div>
                  )}
                  <div className="source-description">{result.summary || 'No summary available'}</div>
                </div>
              </div>
              <div className="source-actions">
                <div className="action-buttons">
                  <button
                    onClick={() => toggleBookmark(result.id, 'arxiv')}
                    className={`action-btn ${isBookmarked ? 'bookmarked' : ''}`}
                    title={isBookmarked ? 'Remove from bookmarks' : 'Add to bookmarks'}
                  >
                    <Bookmark size={16} />
                  </button>
                  <button
                    onClick={() => shareContent(result.title, result.pdf || `https://arxiv.org/abs/${result.id}`)}
                    className="action-btn"
                    title="Share paper"
                  >
                    <Share2 size={16} />
                  </button>
                  <button
                    onClick={() => copyToClipboard(`arXiv:${result.id}`)}
                    className="action-btn"
                    title="Copy arXiv ID"
                  >
                    <Copy size={16} />
                  </button>
                </div>
                <div className="paper-links">
                  <span className="arxiv-id">arXiv:{result.id}</span>
                  <a 
                    href={`https://arxiv.org/abs/${result.id}`}
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="source-link"
                  >
                    <ExternalLink size={16} />
                    View Abstract
                  </a>
                  {result.pdf && (
                    <a 
                      href={result.pdf} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="source-link primary-link"
                    >
                      <Download size={16} />
                      Download PDF
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );

  const renderSynthesis = (synthesis: string) => (
    <div className="results-section">
      <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
        <Zap size={20} />
        AI Synthesis
        <div className="synthesis-actions">
          <button
            onClick={() => copyToClipboard(synthesis)}
            className="action-btn"
            title="Copy synthesis"
          >
            <Copy size={16} />
          </button>
          <button
            onClick={() => shareContent('AI Research Synthesis', window.location.href)}
            className="action-btn"
            title="Share synthesis"
          >
            <Share2 size={16} />
          </button>
        </div>
      </h3>
      <div className="synthesis">
        <ReactMarkdown>{synthesis}</ReactMarkdown>
      </div>
    </div>
  );

  const renderStats = (stats: SearchStats) => (
    <div className="stats-grid">
      <div className="stat-card">
        <div className="stat-icon">
          <BarChart3 size={24} />
        </div>
        <div className="stat-content">
          <div className="stat-number">{stats.totalResults}</div>
          <div className="stat-label">Total Results</div>
        </div>
      </div>
      
      <div className="stat-card">
        <div className="stat-icon">
          <Clock size={24} />
        </div>
        <div className="stat-content">
          <div className="stat-number">{stats.searchTime}ms</div>
          <div className="stat-label">Search Time</div>
        </div>
      </div>
      
      <div className="stat-card">
        <div className="stat-icon">
          <Book size={24} />
        </div>
        <div className="stat-content">
          <div className="stat-number">{stats.wikipediaCount}</div>
          <div className="stat-label">Wikipedia</div>
        </div>
      </div>
      
      <div className="stat-card">
        <div className="stat-icon">
          <FileText size={24} />
        </div>
        <div className="stat-content">
          <div className="stat-number">{stats.arxivCount}</div>
          <div className="stat-label">arXiv Papers</div>
        </div>
      </div>
    </div>
  );

  const renderSearchHistory = () => (
    <div className="search-history">
      <h4>Recent Searches</h4>
      {searchHistory.length === 0 ? (
        <p className="no-history">No recent searches</p>
      ) : (
        <div className="history-list">
          {searchHistory.slice(0, 5).map((historyQuery, index) => (
            <button
              key={index}
              onClick={() => setQuery(historyQuery)}
              className="history-item"
              title="Click to search again"
            >
              <Clock size={14} />
              {historyQuery}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const renderQuickActions = () => (
    <div className="quick-actions">
      <h4>Quick Actions</h4>
      <div className="action-grid">
        <button
          onClick={() => setQuery('artificial intelligence')}
          className="quick-action-btn"
        >
          <Star size={16} />
          AI Research
        </button>
        <button
          onClick={() => setQuery('quantum computing')}
          className="quick-action-btn"
        >
          <Star size={16} />
          Quantum Computing
        </button>
        <button
          onClick={() => setQuery('machine learning')}
          className="quick-action-btn"
        >
          <Star size={16} />
          Machine Learning
        </button>
        <button
          onClick={() => setQuery('climate change')}
          className="quick-action-btn"
        >
          <Star size={16} />
          Climate Science
        </button>
      </div>
    </div>
  );

  const renderFilters = () => (
    <div className={`filters-panel ${showFilters ? 'open' : ''}`}>
      <div className="filter-group">
        <label>Search Type</label>
        <select 
          value={filters.searchType} 
          onChange={(e) => setFilters({...filters, searchType: e.target.value as any})}
        >
          <option value="all">All Sources</option>
          <option value="wikipedia">Wikipedia Only</option>
          <option value="arxiv">arXiv Only</option>
        </select>
      </div>
      
      <div className="filter-group">
        <label>Result Limit</label>
        <select 
          value={filters.resultLimit} 
          onChange={(e) => setFilters({...filters, resultLimit: parseInt(e.target.value)})}
        >
          <option value={3}>3 Results</option>
          <option value={5}>5 Results</option>
          <option value={10}>10 Results</option>
          <option value={20}>20 Results</option>
        </select>
      </div>
      
      <div className="filter-group">
        <label>Date Range</label>
        <select 
          value={filters.dateRange} 
          onChange={(e) => setFilters({...filters, dateRange: e.target.value})}
        >
          <option value="all">All Time</option>
          <option value="1y">Last Year</option>
          <option value="5y">Last 5 Years</option>
          <option value="10y">Last 10 Years</option>
        </select>
      </div>
      
      <div className="filter-group">
        <label>Sort By</label>
        <select 
          value={filters.sortBy} 
          onChange={(e) => setFilters({...filters, sortBy: e.target.value as any})}
        >
          <option value="relevance">Relevance</option>
          <option value="date">Date</option>
          <option value="citations">Citations</option>
        </select>
      </div>
    </div>
  );

  return (
    <div className="app-container">
      <div className="sidebar">
        {renderSearchHistory()}
        {renderQuickActions()}
      </div>
      
      <div className="main-content">
        <div className="header">
          <h1>🔬 Research Assistant</h1>
          <p>Powered by MCP Wiki-arXiv Server + Gemini AI</p>
          
          {health && (
            <div className="status-bar">
              <div className="status-item">
                <span className={`status-indicator ${health.mcpConnected ? 'online' : 'offline'}`}></span>
                MCP Server: {health.mcpConnected ? 'Connected' : 'Disconnected'}
              </div>
              <div className="status-item">
                <span className={`status-indicator ${health.geminiEnabled ? 'online' : 'offline'}`}></span>
                Gemini AI: {health.geminiEnabled ? 'Enabled' : 'Disabled'}
              </div>
            </div>
          )}
        </div>

        <div className="search-card">
          <form onSubmit={handleSearch}>
            <div className="search-container">
              <Search size={20} className="search-icon" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask a research question... (e.g., 'topological quantum computing')"
                className="search-input"
              />
              <button 
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                className="filter-button"
              >
                <Filter size={16} />
              </button>
              <button 
                type="submit" 
                disabled={loading}
                className="search-button"
              >
                {loading ? 'Searching...' : 'Search'}
              </button>
            </div>
          </form>

          {renderFilters()}

          {!health?.geminiEnabled && (
            <div className="warning-banner">
              <AlertCircle size={16} />
              <strong>Note:</strong> Set GEMINI_API_KEY environment variable to enable AI synthesis.
            </div>
          )}
        </div>

        {error && (
          <div className="error">
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        {loading && (
          <div className="loading">
            <div className="loading-content">
              <div className="loading-spinner"></div>
              <div className="loading-text">
                <div>🔍 Searching knowledge sources...</div>
                <div>This may take a few moments while we query Wikipedia and arXiv APIs.</div>
              </div>
            </div>
          </div>
        )}

        {results && (
          <>
            {results.stats && renderStats(results.stats)}
            
            <div className="results-card">
              <div className="results-header">
                <div className="results-title">
                  <CheckCircle size={20} />
                  <span>Search Results for: "{results.query}"</span>
                </div>
                
                <div className="results-tabs">
                  <button 
                    className={`tab ${activeTab === 'all' ? 'active' : ''}`}
                    onClick={() => setActiveTab('all')}
                  >
                    All Results
                  </button>
                  <button 
                    className={`tab ${activeTab === 'wikipedia' ? 'active' : ''}`}
                    onClick={() => setActiveTab('wikipedia')}
                  >
                    Wikipedia ({results.wikipedia.length})
                  </button>
                  <button 
                    className={`tab ${activeTab === 'arxiv' ? 'active' : ''}`}
                    onClick={() => setActiveTab('arxiv')}
                  >
                    arXiv ({results.arxiv.length})
                  </button>
                  {results.synthesis && (
                    <button 
                      className={`tab ${activeTab === 'synthesis' ? 'active' : ''}`}
                      onClick={() => setActiveTab('synthesis')}
                    >
                      AI Synthesis
                    </button>
                  )}
                </div>
              </div>

              <div className="results-content">
                {activeTab === 'all' && (
                  <div>
                    {results.synthesis && renderSynthesis(results.synthesis)}
                    
                    <div className="results-grid">
                      {renderWikipediaResults(results.wikipedia)}
                      {renderArxivResults(results.arxiv)}
                    </div>
                  </div>
                )}

                {activeTab === 'wikipedia' && renderWikipediaResults(results.wikipedia)}
                {activeTab === 'arxiv' && renderArxivResults(results.arxiv)}
                {activeTab === 'synthesis' && results.synthesis && renderSynthesis(results.synthesis)}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default App;
