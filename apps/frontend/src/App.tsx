import { useState } from 'react';
import './App.css';

interface GuessEntry {
  word: string;
  rank: number;
}

function rankColor(rank: number): string {
  if (rank <= 10) return '#16a34a';
  if (rank <= 30) return '#65a30d';
  if (rank <= 60) return '#ca8a04';
  if (rank <= 100) return '#ea580c';
  return '#dc2626';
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
  const [gameStarted, setGameStarted] = useState(false);
  const [guess, setGuess] = useState('');
  const [guesses, setGuesses] = useState<GuessEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [won, setWon] = useState(false);
  const [error, setError] = useState('');

  function startGame(e: React.FormEvent) {
    e.preventDefault();
    if (secretWord.trim()) setGameStarted(true);
  }

  async function submitGuess(e: React.FormEvent) {
    e.preventDefault();
    const word = guess.trim();
    if (!word || loading) return;

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guess: word,
          secretWord,
          previousGuesses: guesses.map((g) => g.word),
        }),
      });

      const data = await res.json();

      if (data.status === 'unknown_word') {
        setError(`"${data.word}" is not in the word list.`);
      } else if (data.status === 'duplicate') {
        setError(`You already guessed "${data.word}".`);
      } else {
        setGuesses((prev) =>
          [...prev, { word: data.word, rank: data.rank }].sort((a, b) => a.rank - b.rank),
        );
        if (data.status === 'winner') setWon(true);
      }
    } catch {
      setError('Could not reach the server. Is the backend running?');
    } finally {
      setLoading(false);
      setGuess('');
    }
  }

  function resetGame() {
    setGameStarted(false);
    setSecretWord('');
    setGuesses([]);
    setWon(false);
    setError('');
  }

  if (!gameStarted) {
    return (
      <div className="screen setup-screen">
        <h1 className="title">Contexto</h1>
        <p className="subtitle">Game master: enter the secret word</p>
        <form onSubmit={startGame} className="setup-form">
          <input
            type="password"
            className="input"
            placeholder="Secret word..."
            value={secretWord}
            onChange={(e) => setSecretWord(e.target.value)}
            autoFocus
            autoComplete="off"
          />
          <button type="submit" className="btn btn-primary" disabled={!secretWord.trim()}>
            Start Game
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="screen game-screen">
      <div className="header">
        <h1 className="title">Contexto</h1>
        <button className="btn btn-ghost" onClick={resetGame}>
          New Game
        </button>
      </div>

      {won ? (
        <div className="winner-banner">
          🎉 You got it in {guesses.length} {guesses.length === 1 ? 'guess' : 'guesses'}!
        </div>
      ) : (
        <form onSubmit={submitGuess} className="guess-form">
          <input
            className="input"
            placeholder="Type a word and press Enter..."
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            disabled={loading}
            autoFocus
            autoComplete="off"
          />
          <button type="submit" className="btn btn-primary" disabled={loading || !guess.trim()}>
            {loading ? '…' : 'Guess'}
          </button>
        </form>
      )}

      {error && <p className="error-msg">{error}</p>}

      {guesses.length > 0 && (
        <div className="guesses-list">
          <div className="guesses-header">
            <span>{guesses.length} guess{guesses.length !== 1 ? 'es' : ''}</span>
          </div>
          {guesses.map((g) => (
            <div key={g.word} className="guess-row" style={{ borderLeftColor: rankColor(g.rank) }}>
              <span className="guess-word">{g.word}</span>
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
    </div>
  );
}
