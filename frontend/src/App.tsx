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
    efficiency?: string; // Captures the new EFF stat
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

    // 1. Search Logic with Error Handling
    const handleSearch = async (val: string) => {
        setSearchTerm(val);
        if (val.length > 2) {
            try {
                const res = await fetch(`http://localhost:5000/api/search-player/${val}`);
                if (!res.ok) throw new Error("Network response was not ok");
                const data = await res.json();
                setSearchResults(data);
            } catch (err) {
                console.error("Search failed:", err);
                setSearchResults([]);
            }
        } else {
            setSearchResults([]);
        }
    };

    // 2. Add Player Logic with Fallbacks
    const addPlayer = async (player: Player) => {
        try {
            const statsRes = await fetch(`http://localhost:5000/api/player-stats/${player.id}`);
            const statsData = await statsRes.json();

            const seasonsRes = await fetch(`http://localhost:5000/api/player-seasons/${player.id}`);
            const seasonsData = await seasonsRes.json();

            // Combine the basic info with the stats and seasons
            const newPlayerCard = {
                ...player,
                ...statsData,
                seasons: seasonsData
            };

            setSelectedPlayers(prev => [...prev, newPlayerCard]);
        } catch (err) {
            console.error("Error fetching player stats:", err);
            // Fallback if backend crashes, so the UI doesn't freeze
            setSelectedPlayers(prev => [...prev, { ...player, points: "0.0", efficiency: "0.0" }]);
        } finally {
            // Always clear the list so it disappears
            setSearchTerm('');
            setSearchResults([]);
        }
    };

    // 3. Update Season Logic
    const updateSeason = async (playerId: string, year: string) => {
        try {
            const res = await fetch(`http://localhost:5000/api/player-stats/${playerId}?season=${year}`);
            const data = await res.json();
            setSelectedPlayers(prev =>
                prev.map(p => p.id === playerId ? { ...p, ...data } : p)
            );
        } catch (err) {
            console.error("Error updating season:", err);
        }
    };

    // 4. Remove Player
    const removePlayer = (id: string) => {
        setSelectedPlayers(selectedPlayers.filter(p => p.id !== id));
    };

    return (
        <div className="container" style={{ position: 'relative' }}>
            <h1 className="title">WNBA Scout Dashboard</h1>

            {/* SEARCH BAR SECTION */}
            <div className="search-container" style={{ position: 'relative', zIndex: 1000 }}>
                <input
                    className="search-input"
                    type="text"
                    placeholder="Search Players (e.g. Ionescu)..."
                    value={searchTerm}
                    onChange={(e) => handleSearch(e.target.value)}
                />

                {/* DROPDOWN LIST */}
                {searchResults.length > 0 && (
                    <ul className="results-list" style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        width: '100%',
                        background: 'white',
                        zIndex: 9999,
                        border: '1px solid #ccc',
                        boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
                    }}>
                        {searchResults.map(p => (
                            <li
                                key={p.id}
                                // onMouseDown is required here instead of onClick!
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    addPlayer(p);
                                }}
                                style={{ padding: '10px 15px', cursor: 'pointer', borderBottom: '1px solid #f0f0f0' }}
                            >
                                <strong>{p.name}</strong> — <span style={{color: '#666'}}>{p.team}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {/* PLAYER CARDS SECTION */}
            <div className="cards-container" style={{ position: 'relative', zIndex: 1 }}>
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
                            {/* Efficiency Rating */}
                            <div className="stat-box efficiency">
                                <h3 className="stat-value">{player.efficiency || "0.0"}</h3>
                                <p className="stat-label">EFF</p>
                            </div>

                            {/* Standard Stats */}
                            <div className="stat-box">
                                <h3 className="stat-value">{player.points || "0.0"}</h3>
                                <p className="stat-label">PPG</p>
                            </div>
                            <div className="stat-box">
                                <h3 className="stat-value">{player.rebounds || "0.0"}</h3>
                                <p className="stat-label">RPG</p>
                            </div>
                            <div className="stat-box">
                                <h3 className="stat-value">{player.assists || "0.0"}</h3>
                                <p className="stat-label">APG</p>
                            </div>
                            <div className="stat-box">
                                <h3 className="stat-value">{player.tpm || "0.0"}</h3>
                                <p className="stat-label">3PM</p>
                            </div>
                            <div className="stat-box">
                                <h3 className="stat-value">{player.steals || "0.0"}</h3>
                                <p className="stat-label">SPG</p>
                            </div>
                            <div className="stat-box">
                                <h3 className="stat-value">{player.blocks || "0.0"}</h3>
                                <p className="stat-label">BPG</p>
                            </div>
                        </div>

                        {/* Career Totals */}
                        <div className="career-totals">
                            <h4>Career Totals ({player.career?.totalGames || 0} Games)</h4>
                            <div className="career-grid">
                                <div className="career-item">
                                    <span className="label">PTS</span>
                                    <span className="value">{player.career?.totalPoints || 0}</span>
                                </div>
                                <div className="career-item">
                                    <span className="label">REB</span>
                                    <span className="value">{player.career?.totalRebs || 0}</span>
                                </div>
                                <div className="career-item">
                                    <span className="label">AST</span>
                                    <span className="value">{player.career?.totalAsts || 0}</span>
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