import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import axios from 'axios';
import { spawn } from 'child_process';
import { ChromaClient, Collection } from 'chromadb';
import { GuessDto } from './dto/guess.dto';

const OLLAMA_URL = 'http://108.181.198.162:11434/api/embed';
const OLLAMA_MODEL = 'nomic-embed-text';
const CHROMA_HOST = 'localhost';
const CHROMA_PORT = 8000;
const CHROMA_PATH = '/Users/kokisalam/chromadb';
const CHROMA_BIN = '/Users/kokisalam/Library/Python/3.9/bin/chroma';
const COLLECTION_NAME = 'words';
const TOTAL_WORDS = 170;

export interface GuessResult {
  status: 'ok' | 'unknown_word' | 'duplicate' | 'winner';
  word: string;
  rank: number;
}

@Injectable()
export class GuessService implements OnModuleInit {
  private readonly logger = new Logger(GuessService.name);
  private collection: Collection;

  async onModuleInit() {
    await this.ensureChromaRunning();
    const client = new ChromaClient({ host: CHROMA_HOST, port: CHROMA_PORT, ssl: false });
    this.collection = await client.getCollection({ name: COLLECTION_NAME });
    this.logger.log(`Connected to ChromaDB collection "${COLLECTION_NAME}"`);
  }

  async guess(dto: GuessDto): Promise<GuessResult> {
    const word = dto.guess.toLowerCase().trim();
    const secretWord = dto.secretWord.toLowerCase().trim();

    const exists = await this.collection.get({ ids: [word] });
    if (exists.ids.length === 0) {
      return { status: 'unknown_word', word, rank: -1 };
    }
    

    const prevCleaned = dto.previousGuesses.map((g) => g.toLowerCase().trim());
    if (prevCleaned.includes(word)) {
      return { status: 'duplicate', word, rank: -1 };
    }

    await this.embedWord(word);

    const secretEmbedding = await this.embedWord(secretWord);
    const results = await this.collection.query({
      queryEmbeddings: [secretEmbedding],
      nResults: TOTAL_WORDS,
    });

    const ids = results.ids[0];
    const rankIndex = ids.indexOf(word);
    const rank = rankIndex === -1 ? TOTAL_WORDS : rankIndex + 1;

    const status = word === secretWord ? 'winner' : 'ok';
    return { status, word, rank };
  }

  private async embedWord(word: string): Promise<number[]> {
    const response = await axios.post(OLLAMA_URL, {
      model: OLLAMA_MODEL,
      input: word,
    });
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
      detached: true,
      stdio: 'ignore',
    }).unref();

    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 500));
      try {
        await axios.get(heartbeat);
        this.logger.log('ChromaDB server ready');
        return;
      } catch {}
    }
    throw new Error('ChromaDB server failed to start after 10s');
  }
}
