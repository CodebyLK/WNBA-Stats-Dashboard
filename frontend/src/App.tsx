import { useState } from 'react';
import './App.css';

interface Player {
  id: string;
  name: string;
  team: string;
  season?: string;
  points?: string;
  rebounds?: string;
  assists?: string;
  steals?: string;
  blocks?: string;
  tpm?: string;
  seasons?: string[];
  career?: {
    totalPoints: number;
    totalRebs: number;
    totalAsts: number;
    totalGames: number;
  };
}

function App() {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<Player[]>([]);
  const [selectedPlayers, setSelectedPlayers] = useState<Player[]>([]);

  const handleSearch = async (val: string) => {
    setSearchTerm(val);
    if (val.length > 2) {
      const res = await fetch(`http://localhost:5000/api/search-player/${val}`);
      const data = await res.json();
      setSearchResults(data);
    } else {
      setSearchResults([]);
    }
  };

  const addPlayer = async (player: Player) => {
    const statsRes = await fetch(`http://localhost:5000/api/player-stats/${player.id}`);
    const statsData = await statsRes.json();
    
    const seasonsRes = await fetch(`http://localhost:5000/api/player-seasons/${player.id}`);
    const seasonsData = await seasonsRes.json();

    setSelectedPlayers([...selectedPlayers, { ...statsData, id: player.id, seasons: seasonsData }]);
    setSearchTerm('');
    setSearchResults([]);
  };

  const updateSeason = async (playerId: string, year: string) => {
    const res = await fetch(`http://localhost:5000/api/player-stats/${playerId}?season=${year}`);
    const data = await res.json();
    setSelectedPlayers(prev => prev.map(p => p.id === playerId ? { ...p, ...data } : p));
  };

  const removePlayer = (id: string) => {
    setSelectedPlayers(selectedPlayers.filter(p => p.id !== id));
  };

  return (
    <div className="container">
      <h1 className="title">WNBA Scout Dashboard</h1>
      
      <div className="search-container">
        <input 
          className="search-input"
          type="text" 
          placeholder="Search Players (e.g. Ionescu)..." 
          value={searchTerm}
          onChange={(e) => handleSearch(e.target.value)}
        />
        {searchResults.length > 0 && (
          <ul className="results-list">
            {searchResults.map(p => (
              <li key={p.id} onClick={() => addPlayer(p)}>{p.name} — {p.team}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="cards-container">
        {selectedPlayers.map(player => (
          <div className="player-card" key={player.id}>
            <button className="delete-btn" onClick={() => removePlayer(player.id)}>×</button>
            
            <div className="card-header">
              <div className="player-info">
                <h2>{player.name}</h2>
                <p className="team-name">{player.team}</p>
              </div>
              <select 
                className="season-dropdown"
                value={player.season} 
                onChange={(e) => updateSeason(player.id, e.target.value)}
              >
                {player.seasons?.map(year => (
                  <option key={year} value={year}>{year} Season</option>
                ))}
              </select>
            </div>

            <div className="stats-grid">
              <div className="stat-box"><h3>{player.points}</h3><p>PPG</p></div>
              <div className="stat-box"><h3>{player.rebounds}</h3><p>RPG</p></div>
              <div className="stat-box"><h3>{player.assists}</h3><p>APG</p></div>
              <div className="stat-box"><h3>{player.tpm}</h3><p>3PM</p></div>
              <div className="stat-box"><h3>{player.steals}</h3><p>SPG</p></div>
              <div className="stat-box"><h3>{player.blocks}</h3><p>BPG</p></div>
            </div>

            <div className="career-totals">
              <h4>Career Totals ({player.career?.totalGames} Games)</h4>
              <div className="career-grid">
                <div className="career-item">
                  <span className="label">PTS</span>
                  <span className="value">{player.career?.totalPoints}</span>
                </div>
                <div className="career-item">
                  <span className="label">REB</span>
                  <span className="value">{player.career?.totalRebs}</span>
                </div>
                <div className="career-item">
                  <span className="label">AST</span>
                  <span className="value">{player.career?.totalAsts}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;