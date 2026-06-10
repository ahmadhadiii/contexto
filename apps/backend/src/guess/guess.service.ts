import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import axios from 'axios';
import { spawn } from 'child_process';
import { ChromaClient, Collection } from 'chromadb';
import { GuessDto } from './dto/guess.dto';
import { HintDto } from './dto/hint.dto';

const OLLAMA_URL = 'http://108.181.198.162:11434/api/embed';
const OLLAMA_MODEL = 'qwen3-embedding:4b';
const CHROMA_HOST = 'localhost';
const CHROMA_PORT = 8000;
const CHROMA_PATH = '/Users/kokisalam/chromadb';
const CHROMA_BIN = '/Users/kokisalam/Library/Python/3.9/bin/chroma';

const COLLECTIONS = {
  soccer: 'words-soccer',
} as const;

const CATEGORY_PREFIXES: Record<string, string> = {
  soccer: 'football soccer',
};

type Category = keyof typeof COLLECTIONS;

export interface GuessResult {
  status: 'ok' | 'unknown_word' | 'duplicate' | 'winner';
  word: string;
  rank: number;
}

@Injectable()
export class GuessService implements OnModuleInit {
  private readonly logger = new Logger(GuessService.name);
  private collections: Record<Category, Collection> = {} as Record<Category, Collection>;
  private sizes: Record<Category, number> = {} as Record<Category, number>;

  async onModuleInit() {
    await this.ensureChromaRunning();
    const client = new ChromaClient({ host: CHROMA_HOST, port: CHROMA_PORT, ssl: false });
    for (const [key, name] of Object.entries(COLLECTIONS) as [Category, string][]) {
      this.collections[key] = await client.getCollection({ name });
      this.sizes[key as Category] = await this.collections[key as Category].count();
      this.logger.log(`Connected to "${name}" (${this.sizes[key as Category]} words)`);
    }
  }

  private col(category: string): Collection {
    return this.collections[(category as Category) in COLLECTIONS ? (category as Category) : 'soccer'];
  }

  private totalWords(category: string): number {
    return this.sizes[(category as Category) in this.sizes ? (category as Category) : 'soccer'];
  }

  async getRandomWord(category: string): Promise<{ word: string }> {
    const result = await this.col(category).get({ limit: 200 });
    const ids = result.ids;
    return { word: ids[Math.floor(Math.random() * ids.length)] };
  }

  private async getStoredEmbedding(word: string, category: string): Promise<number[]> {
    const result = await this.col(category).get({ ids: [word], include: ['embeddings'] as any });
    if (result.embeddings?.[0]) return result.embeddings[0];
    return this.embedWord(word, category);
  }

  async getRankedWords(secretWord: string, category: string): Promise<{ word: string; rank: number }[]> {
    const embedding = await this.getStoredEmbedding(secretWord.toLowerCase().trim(), category);
    const results = await this.col(category).query({
      queryEmbeddings: [embedding],
      nResults: this.totalWords(category),
    });
    return results.ids[0].map((word, i) => ({ word, rank: i + 1 }));
  }

  async guess(dto: GuessDto): Promise<GuessResult> {
    const word = dto.guess.toLowerCase().trim();
    const secretWord = dto.secretWord.toLowerCase().trim();
    const category = dto.category ?? 'tech';

    const exists = await this.col(category).get({ ids: [word] });
    if (exists.ids.length === 0) return { status: 'unknown_word', word, rank: -1 };

    const prevCleaned = dto.previousGuesses.map((g) => g.toLowerCase().trim());
    if (prevCleaned.includes(word)) return { status: 'duplicate', word, rank: -1 };

    const secretEmbedding = await this.getStoredEmbedding(secretWord, category);
    const results = await this.col(category).query({
      queryEmbeddings: [secretEmbedding],
      nResults: this.totalWords(category),
    });

    const ids = results.ids[0];
    const rank = ids.indexOf(word) + 1 || this.totalWords(category);
    const status = word === secretWord ? 'winner' : 'ok';
    return { status, word, rank };
  }

  async getHint(dto: HintDto): Promise<{ word: string; rank: number }> {
    const ranked = await this.getRankedWords(dto.secretWord.toLowerCase().trim(), dto.category ?? 'tech');
    const secret = dto.secretWord.toLowerCase().trim();
    const guessed = new Set([...dto.previousGuesses.map((g) => g.toLowerCase().trim()), secret]);
    const candidates = ranked.filter((r) => !guessed.has(r.word)).slice(0, 50);
    if (candidates.length === 0) return ranked[1] ?? ranked[0];
    const pool = candidates.slice(0, Math.min(20, candidates.length));
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private async embedWord(word: string, category = ''): Promise<number[]> {
    const prefix = CATEGORY_PREFIXES[category] ?? '';
    const input = prefix ? `${prefix} ${word}` : word;
    const response = await axios.post(OLLAMA_URL, { model: OLLAMA_MODEL, input });
    return response.data.embeddings[0];
  }

  private async ensureChromaRunning() {
    const heartbeat = `http://${CHROMA_HOST}:${CHROMA_PORT}/api/v2/heartbeat`;
    try {
      await axios.get(heartbeat);
      this.logger.log('ChromaDB server already running');
      return;
    } catch {
      this.logger.log('Starting ChromaDB server...');
    }
    spawn(CHROMA_BIN, ['run', '--path', CHROMA_PATH, '--port', String(CHROMA_PORT)], {
      detached: true, stdio: 'ignore',
    }).unref();
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 500));
      try { await axios.get(heartbeat); this.logger.log('ChromaDB server ready'); return; } catch {}
    }
    throw new Error('ChromaDB server failed to start after 10s');
  }
}
