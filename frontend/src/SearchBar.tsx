import { useState } from 'react';

interface SearchResult {
  id: string;
  name: string;
  team: string;
}

export function SearchBar({ onSelect }: { onSelect: (id: string, name: string) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);

  const handleSearch = (val: string) => {
    setQuery(val);
    if (val.length > 2) {
      fetch(`http://localhost:5000/api/search-player/${val}`)
        .then(res => res.json())
        .then(data => setResults(data));
    } else {
      setResults([]);
    }
  };

  return (
    <div style={{ marginBottom: '2rem', position: 'relative' }}>
      <input
        type="text"
        placeholder="Search WNBA Players (e.g. Clark, Reese, Ionescu)..."
        value={query}
        onChange={(e) => handleSearch(e.target.value)}
        style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
      />
      {results.length > 0 && (
        <div style={{ position: 'absolute', background: 'white', width: '100%', border: '1px solid #ddd', borderRadius: '8px', zIndex: 10 }}>
          {results.map(r => (
            <div 
              key={r.id} 
              onClick={() => { onSelect(r.id, r.name); setResults([]); setQuery(""); }}
              style={{ padding: '10px', cursor: 'pointer', borderBottom: '1px solid #eee' }}
            >
              <strong>{r.name}</strong> - {r.team}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}