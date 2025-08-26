import { z } from 'zod';

// Wikipedia schemas
export const WikipediaSearchResultSchema = z.object({
  title: z.string(),
  description: z.string(),
  url: z.string(),
});

export const WikipediaPageSchema = z.object({
  title: z.string(),
  extract: z.string(),
  url: z.string(),
});

// arXiv schemas
export const ArxivPaperSchema = z.object({
  id: z.string(),
  title: z.string(),
  authors: z.array(z.string()),
  summary: z.string(),
  pdf: z.string().optional(),
});

// Tool input schemas
export const SearchWikipediaInputSchema = z.object({
  query: z.string().min(1).max(500),
});

export const SearchArxivInputSchema = z.object({
  query: z.string().min(1).max(500),
  max_results: z.number().int().min(1).max(20).optional().default(10),
});

// Resource path schemas
export const WikipediaResourcePathSchema = z.object({
  title: z.string(),
});

export const ArxivResourcePathSchema = z.object({
  id: z.string(),
});

// Error schemas
export const ErrorTypeSchema = z.enum([
  'NetworkError',
  'RateLimited',
  'UpstreamBadResponse',
  'SchemaValidationError',
  'InputValidationError',
  'Timeout',
]);

// Type exports
export type WikipediaSearchResult = z.infer<typeof WikipediaSearchResultSchema>;
export type WikipediaPage = z.infer<typeof WikipediaPageSchema>;
export type ArxivPaper = z.infer<typeof ArxivPaperSchema>;
export type SearchWikipediaInput = z.infer<typeof SearchWikipediaInputSchema>;
export type SearchArxivInput = z.infer<typeof SearchArxivInputSchema>;
export type WikipediaResourcePath = z.infer<typeof WikipediaResourcePathSchema>;
export type ArxivResourcePath = z.infer<typeof ArxivResourcePathSchema>;
export type ErrorType = z.infer<typeof ErrorTypeSchema>;
