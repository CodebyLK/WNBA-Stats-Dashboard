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
    efficiency?: string;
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

    const [isLoading, setIsLoading] = useState(false);
    const [compareMode, setCompareMode] = useState(false);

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

    const addPlayer = async (player: Player) => {
        setIsLoading(true);
        setSearchTerm('');
        setSearchResults([]);

        try {
            const statsRes = await fetch(`http://localhost:5000/api/player-stats/${player.id}`);
            const statsData = await statsRes.json();

            const seasonsRes = await fetch(`http://localhost:5000/api/player-seasons/${player.id}`);
            const seasonsData = await seasonsRes.json();

            const newPlayerCard = {
                ...player,
                ...statsData,
                seasons: seasonsData
            };

            setSelectedPlayers(prev => [...prev, newPlayerCard]);
        } catch (err) {
            console.error("Error fetching player stats:", err);
            setSelectedPlayers(prev => [...prev, { ...player, points: "0.0", efficiency: "0.0" }]);
        } finally {
            setIsLoading(false);
        }
    };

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

    const removePlayer = (id: string) => {
        setSelectedPlayers(selectedPlayers.filter(p => p.id !== id));
        if (selectedPlayers.length <= 2) {
            setCompareMode(false);
        }
    };

    // Helper function to build our native CSS bars
    const renderCompareRow = (label: string, key: keyof Player, maxValue: number) => {
        const p1 = selectedPlayers[0];
        const p2 = selectedPlayers[1];

        // Safely parse the numbers
        const val1 = parseFloat((p1[key] as string) || "0");
        const val2 = parseFloat((p2[key] as string) || "0");

        // Calculate percentage width relative to a realistic "max" value in the WNBA
        const pct1 = Math.min((val1 / maxValue) * 100, 100);
        const pct2 = Math.min((val2 / maxValue) * 100, 100);

        return (
            <div className="stat-row" key={label}>
                <div className="bar-wrapper left">
                    <div className="stat-bar p1" style={{ width: `${pct1}%` }}>
                        {val1.toFixed(1)}
                    </div>
                </div>
                <div className="stat-name">{label}</div>
                <div className="bar-wrapper right">
                    <div className="stat-bar p2" style={{ width: `${pct2}%` }}>
                        {val2.toFixed(1)}
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="container" style={{ position: 'relative' }}>
            <h1 className="title">WNBA Scout Dashboard</h1>

            <div className="search-container" style={{ position: 'relative', zIndex: 1000 }}>
                <input
                    className="search-input"
                    type="text"
                    placeholder="Search Players (e.g. Ionescu)..."
                    value={searchTerm}
                    onChange={(e) => handleSearch(e.target.value)}
                    disabled={isLoading}
                />

                {searchResults.length > 0 && (
                    <ul className="results-list" style={{
                        position: 'absolute', top: '100%', left: 0, width: '100%',
                        background: 'white', zIndex: 9999, border: '1px solid #ccc',
                        boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
                    }}>
                        {searchResults.map(p => (
                            <li
                                key={p.id}
                                onMouseDown={(e) => { e.preventDefault(); addPlayer(p); }}
                                style={{ padding: '10px 15px', cursor: 'pointer', borderBottom: '1px solid #f0f0f0' }}
                            >
                                <strong>{p.name}</strong> — <span style={{color: '#666'}}>{p.team}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {isLoading && <div className="loader"></div>}

            {selectedPlayers.length === 2 && (
                <div className="compare-controls">
                    <button className="compare-btn" onClick={() => setCompareMode(!compareMode)}>
                        {compareMode ? "Show Player Cards" : "Compare Head-to-Head"}
                    </button>
                </div>
            )}

            {/* THE NATIVE COMPARISON DASHBOARD */}
            {compareMode && selectedPlayers.length === 2 ? (
                <div className="compare-dashboard">
                    <div className="compare-headers">
                        <div className="p1-header">
                            <h2>{selectedPlayers[0].name}</h2>
                            <p>{selectedPlayers[0].team}</p>
                        </div>
                        <div className="p2-header">
                            <h2>{selectedPlayers[1].name}</h2>
                            <p>{selectedPlayers[1].team}</p>
                        </div>
                    </div>

                    {/* We pass a "Max Value" so the bars scale nicely (e.g. 30 points is 100% width) */}
                    {renderCompareRow("EFFICIENCY", "efficiency", 40)}
                    {renderCompareRow("POINTS", "points", 30)}
                    {renderCompareRow("REBOUNDS", "rebounds", 15)}
                    {renderCompareRow("ASSISTS", "assists", 10)}
                    {renderCompareRow("STEALS", "steals", 4)}
                    {renderCompareRow("BLOCKS", "blocks", 4)}
                    {renderCompareRow("3-POINTERS", "tpm", 5)}

                </div>
            ) : (
                /* STANDARD CARDS VIEW */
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
                                <div className="stat-box efficiency">
                                    <h3 className="stat-value">{player.efficiency || "0.0"}</h3>
                                    <p className="stat-label">EFF</p>
                                </div>
                                <div className="stat-box"><h3 className="stat-value">{player.points || "0.0"}</h3><p className="stat-label">PPG</p></div>
                                <div className="stat-box"><h3 className="stat-value">{player.rebounds || "0.0"}</h3><p className="stat-label">RPG</p></div>
                                <div className="stat-box"><h3 className="stat-value">{player.assists || "0.0"}</h3><p className="stat-label">APG</p></div>
                                <div className="stat-box"><h3 className="stat-value">{player.tpm || "0.0"}</h3><p className="stat-label">3PM</p></div>
                                <div className="stat-box"><h3 className="stat-value">{player.steals || "0.0"}</h3><p className="stat-label">SPG</p></div>
                                <div className="stat-box"><h3 className="stat-value">{player.blocks || "0.0"}</h3><p className="stat-label">BPG</p></div>
                            </div>

                            <div className="career-totals">
                                <h4>Career Totals ({player.career?.totalGames || 0} Games)</h4>
                                <div className="career-grid">
                                    <div className="career-item"><span className="label">PTS</span><span className="value">{player.career?.totalPoints || 0}</span></div>
                                    <div className="career-item"><span className="label">REB</span><span className="value">{player.career?.totalRebs || 0}</span></div>
                                    <div className="career-item"><span className="label">AST</span><span className="value">{player.career?.totalAsts || 0}</span></div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default App;