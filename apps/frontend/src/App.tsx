import { useEffect, useState } from 'react';
import './App.css';

const MAX_HINTS = Infinity;

interface GuessEntry {
  word: string;
  rank: number;
  isHint?: boolean;
}

interface RankedWord {
  word: string;
  rank: number;
}

function rankColor(rank: number): string {
  if (rank === 1) return '#fbbf24';
  if (rank <= 10) return '#4ade80';
  if (rank <= 30) return '#86efac';
  if (rank <= 60) return '#fcd34d';
  if (rank <= 100) return '#fb923c';
  return '#f87171';
}

function rankLabel(rank: number): string {
  if (rank === 1) return '🏆';
  if (rank <= 10) return 'Hot';
  if (rank <= 30) return 'Warm';
  if (rank <= 60) return 'Lukewarm';
  if (rank <= 100) return 'Cold';
  return 'Freezing';
}

export default function App() {
  const [secretWord, setSecretWord] = useState('');
  const [initializing, setInitializing] = useState(true);
  const [guess, setGuess] = useState('');
  const [guesses, setGuesses] = useState<GuessEntry[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [won, setWon] = useState(false);
  const [error, setError] = useState('');
  const [hintsUsed, setHintsUsed] = useState(0);
  const [rankedWords, setRankedWords] = useState<RankedWord[] | null>(null);
  const [rankedLoading, setRankedLoading] = useState(false);
  const [lastGuessed, setLastGuessed] = useState('');
  const category = 'soccer';
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    loadNewWord();
  }, []);

  useEffect(() => {
    if (!won || !secretWord) return;
    setRankedLoading(true);
    fetch(`/words/ranked?secretWord=${encodeURIComponent(secretWord)}&category=${category}`)
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then(setRankedWords)
      .catch(() => setRankedWords([]))
      .finally(() => setRankedLoading(false));
  }, [won, secretWord]);

  function loadNewWord(cat = category) {
    setInitializing(true);
    setError('');
    fetch(`/word?category=${cat}`)
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((data) => setSecretWord(data.word))
      .catch(() => setError('Could not load a word. Is the server running?'))
      .finally(() => setInitializing(false));
  }

  function newGame() {
    setWon(false);
    setGaveUp(false);
    setGuesses([]);
    setError('');
    setHintsUsed(0);
    setRankedWords(null);
    setLastGuessed('');
    loadNewWord();
  }

  async function submitGuess(e: React.FormEvent) {
    e.preventDefault();
    const word = guess.trim();
    if (!word || submitting) return;

    setSubmitting(true);
    setError('');
    setLastGuessed('');

    try {
      const res = await fetch('/guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guess: word,
          secretWord,
          previousGuesses: guesses.map((g) => g.word),
          category,
        }),
      });

      const data = await res.json();

      if (data.status === 'unknown_word') {
        setError(`"${data.word}" is not in the word list.`);
      } else if (data.status === 'duplicate') {
        const wasHint = guesses.some((g) => g.word === data.word && g.isHint);
        setError(wasHint ? `"${data.word}" was already revealed as a hint.` : `You already guessed "${data.word}".`);
      } else {
        setGuesses((prev) =>
          [...prev, { word: data.word, rank: data.rank }].sort((a, b) => a.rank - b.rank),
        );
        setLastGuessed(data.word);
        if (data.status === 'winner') setWon(true);
      }
    } catch {
      setError('Could not reach the server.');
    } finally {
      setSubmitting(false);
      setGuess('');
    }
  }

  async function requestHint() {
    if (hintsUsed >= MAX_HINTS || submitting) return;
    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secretWord,
          previousGuesses: guesses.map((g) => g.word),
          category,
        }),
      });
      const hint = await res.json();
      setGuesses((prev) =>
        [...prev, { word: hint.word, rank: hint.rank, isHint: true }].sort(
          (a, b) => a.rank - b.rank,
        ),
      );
      setHintsUsed((h) => h + 1);
    } catch {
      setError('Could not get a hint.');
    } finally {
      setSubmitting(false);
    }
  }

  const guessedSet = new Set(guesses.map((g) => g.word));
  const regularGuessCount = guesses.filter((g) => !g.isHint).length;
  const sortedGuesses = [...guesses].sort((a, b) => a.rank - b.rank);

  if (initializing) {
    return (
      <div className="screen center">
        <h1 className="title">Contexto</h1>
        <p className="muted">Loading game…</p>
      </div>
    );
  }

  return (
    <div className="screen game-screen">
      <div className="header">
        <h1 className="title">Contexto</h1>
        <div className="header-actions">
          {!won && !gaveUp && (
            <button className="btn btn-danger" onClick={() => { setGaveUp(true); setWon(true); }}>
              Give Up
            </button>
          )}
          <button className="btn btn-ghost" onClick={newGame}>New Game</button>
        </div>
      </div>

      {!won && (
        <>
          <form onSubmit={submitGuess} className="guess-form">
            <input
              className="input"
              placeholder="Type a word and press Enter…"
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              disabled={submitting}
              autoFocus
              autoComplete="off"
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || !guess.trim()}
            >
              {submitting ? '…' : 'Guess'}
            </button>
          </form>

          <div className="toolbar">
            <span className="muted">
              {regularGuessCount} {regularGuessCount === 1 ? 'guess' : 'guesses'}
            </span>
            <button
              className="btn btn-hint"
              onClick={requestHint}
              disabled={hintsUsed >= MAX_HINTS || submitting}
            >
              💡 Hint
            </button>
          </div>
        </>
      )}

      {won && (
        <div className={`winner-banner${gaveUp ? ' gave-up' : ''}`}>
          <span>
            {gaveUp
              ? `😔 The word was "${secretWord}". Better luck next time!`
              : `🎉 You got it in ${regularGuessCount} ${regularGuessCount === 1 ? 'guess' : 'guesses'}!`}
          </span>
          <button className="btn btn-ghost btn-sm" onClick={newGame}>
            Play Again
          </button>
        </div>
      )}

      {error && <p className="error-msg">{error}</p>}

      {guesses.length > 0 && (
        <div className="guesses-list">
          {sortedGuesses.map((g) => (
            <div
              key={g.word}
              className={`guess-row${g.isHint ? ' hint-row' : ''}${g.word === lastGuessed ? ' just-guessed' : ''}`}
              style={{ borderLeftColor: rankColor(g.rank) }}
            >
              <span className="guess-word">
                {g.isHint && <span className="hint-icon">💡 </span>}
                {g.word}
              </span>
              <span className="guess-meta">
                <span className="guess-label" style={{ color: rankColor(g.rank) }}>
                  {rankLabel(g.rank)}
                </span>
                <span className="guess-rank" style={{ color: rankColor(g.rank) }}>
                  #{g.rank}
                </span>
              </span>
            </div>
          ))}
        </div>
      )}

      {won && (
        <div className="word-list-section">
          <h2 className="section-title">All 281 words — ranked by closeness</h2>
          {rankedLoading && <p className="muted">Loading word list…</p>}
          {rankedWords && (
            <div className="word-grid">
              {rankedWords.map(({ word, rank }) => {
                const isSecret = rank === 1;
                const isGuessed = guessedSet.has(word);
                return (
                  <div
                    key={word}
                    className={`word-chip${isSecret ? ' chip-secret' : ''}${isGuessed && !isSecret ? ' chip-guessed' : ''}`}
                    style={isSecret || isGuessed ? { borderColor: rankColor(rank) } : undefined}
                  >
                    <span className="chip-rank">#{rank}</span>
                    <span className="chip-word">{word}</span>
                    {isSecret && <span>🏆</span>}
                    {isGuessed && !isSecret && <span className="chip-check">✓</span>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
