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
        if (val.length > 1) {
            const res = await fetch(`http://localhost:5000/api/search-player/${val}`);
            const data = await res.json();
            setSearchResults(data);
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

            setSelectedPlayers(prev => [...prev, { ...player, ...statsData, seasons: seasonsData }]);
        } catch (err) {
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };

    const updateSeason = async (playerId: string, year: string) => {
        const res = await fetch(`http://localhost:5000/api/player-stats/${playerId}?season=${year}`);
        const data = await res.json();
        setSelectedPlayers(prev => prev.map(p => p.id === playerId ? { ...p, ...data } : p));
    };

    const renderBentoStat = (val: string | undefined, label: string, isHero = false) => (
        <div className={`bento-item ${isHero ? 'hero' : ''}`}>
            <p className="stat-value">{val || "0.0"}</p>
            <p className="stat-label">{label}</p>
        </div>
    );

    const renderCompareRow = (label: string, key: keyof Player, max: number) => {
        const v1 = parseFloat(selectedPlayers[0][key] as string || "0");
        const v2 = parseFloat(selectedPlayers[1][key] as string || "0");
        return (
            <div className="stat-row">
                <div className="bar-container" style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <div className="stat-bar p1" style={{ width: `${(v1/max)*100}%` }}>{v1}</div>
                </div>
                <div className="stat-label-center">{label}</div>
                <div className="bar-container">
                    <div className="stat-bar p2" style={{ width: `${(v2/max)*100}%` }}>{v2}</div>
                </div>
            </div>
        );
    };

    return (
        <div className="container">
            <h1 className="title">WNBA <span style={{color: 'var(--wnba-orange)'}}>SCOUT</span></h1>

            <div className="search-container">
                <input
                    className="search-input"
                    placeholder="Search players (e.g. Clark, Stewart)..."
                    value={searchTerm}
                    onChange={(e) => handleSearch(e.target.value)}
                />

                {searchResults.length > 0 && (
                    <div className="results-list">
                        {searchResults.map(p => (
                            <div key={p.id} onClick={() => addPlayer(p)} className="search-result-item">
                                <strong>{p.name}</strong> <span style={{color: '#94a3b8', marginLeft: '10px'}}>{p.team}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {isLoading && <div className="loader"></div>}

            {selectedPlayers.length === 2 && (
                <div className="compare-btn-container">
                    <button className="compare-btn" onClick={() => setCompareMode(!compareMode)}>
                        {compareMode ? "EXIT COMPARISON" : "COMPARE STATS"}
                    </button>
                </div>
            )}

            {compareMode && selectedPlayers.length === 2 ? (
                <div className="compare-dashboard">
                    {renderCompareRow("EFFICIENCY", "efficiency", 40)}
                    {renderCompareRow("POINTS", "points", 30)}
                    {renderCompareRow("REBOUNDS", "rebounds", 15)}
                    {renderCompareRow("ASSISTS", "assists", 12)}
                    {renderCompareRow("STEALS", "steals", 5)}
                    {renderCompareRow("BLOCKS", "blocks", 5)}
                </div>
            ) : (
                <div className="cards-container">
                    {selectedPlayers.map(player => (
                        <div className="player-card" key={player.id}>
                            <div className="card-header">
                                <div>
                                    <h2 className="player-name">{player.name}</h2>
                                    <p className="team-name">{player.team}</p>
                                </div>
                                <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                                    <select
                                        className="season-dropdown"
                                        value={player.season}
                                        onChange={(e) => updateSeason(player.id, e.target.value)}
                                    >
                                        {player.seasons?.map(year => (
                                            <option key={year} value={year}>{year} Season</option>
                                        ))}
                                    </select>
                                    <button onClick={() => setSelectedPlayers(selectedPlayers.filter(p => p.id !== player.id))} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '2rem', cursor: 'pointer', lineHeight: '1' }}>×</button>
                                </div>
                            </div>

                            <div className="bento-grid">
                                {renderBentoStat(player.efficiency, "Efficiency", true)}
                                {renderBentoStat(player.points, "Points")}
                                {renderBentoStat(player.rebounds, "Rebounds")}
                                {renderBentoStat(player.assists, "Assists")}
                                {renderBentoStat(player.tpm, "3PM")}
                                {renderBentoStat(player.steals, "Steals")}
                                {renderBentoStat(player.blocks, "Blocks")}
                            </div>

                            <div className="career-section">
                                <p className="career-title">Career Totals — {player.career?.totalGames || 0} Games</p>
                                <div className="career-flex">
                                    <div className="career-pill"><span>PTS</span><span>{player.career?.totalPoints || 0}</span></div>
                                    <div className="career-pill"><span>REB</span><span>{player.career?.totalRebs || 0}</span></div>
                                    <div className="career-pill"><span>AST</span><span>{player.career?.totalAsts || 0}</span></div>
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