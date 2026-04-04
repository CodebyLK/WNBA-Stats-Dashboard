import { useState } from 'react';
import './App.css';

interface Player {
    id: string;
    name: string;
    team: string;
    points?: string;
    rebounds?: string;
    assists?: string;
    steals?: string;
    blocks?: string;
    tpm?: string;
    efficiency?: string;
    seasons?: string[];
    season?: string;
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
        }
    };

    const addPlayer = async (player: Player) => {
        setIsLoading(true);
        setSearchTerm('');
        setSearchResults([]);
        const res = await fetch(`http://localhost:5000/api/player-stats/${player.id}`);
        const stats = await res.json();
        setSelectedPlayers(prev => [...prev, { ...player, ...stats }]);
        setIsLoading(false);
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

            <input
                className="search-input"
                placeholder="Search players..."
                value={searchTerm}
                onChange={(e) => handleSearch(e.target.value)}
            />

            {searchResults.length > 0 && (
                <div style={{ background: 'var(--glass)', borderRadius: '12px', marginTop: '10px' }}>
                    {searchResults.map(p => (
                        <div key={p.id} onClick={() => addPlayer(p)} style={{ padding: '15px', cursor: 'pointer' }}>
                            {p.name} - {p.team}
                        </div>
                    ))}
                </div>
            )}

            {isLoading && <div className="loader"></div>}

            {selectedPlayers.length === 2 && (
                <div style={{ textAlign: 'center', margin: '30px 0' }}>
                    <button className="compare-btn" onClick={() => setCompareMode(!compareMode)} style={{ padding: '12px 24px', borderRadius: '12px', background: 'var(--wnba-orange)', color: 'white', border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>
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
                                <button onClick={() => setSelectedPlayers(selectedPlayers.filter(p => p.id !== player.id))} style={{ background: 'none', border: 'none', color: '#666', fontSize: '1.5rem', cursor: 'pointer' }}>×</button>
                            </div>

                            <div className="bento-grid">
                                {renderBentoStat(player.efficiency, "Efficiency", true)}
                                {renderBentoStat(player.points, "Points")}
                                {renderBentoStat(player.rebounds, "Rebounds")}
                                {renderBentoStat(player.assists, "Assists")}
                                {renderBentoStat(player.tpm, "3PM")}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default App;