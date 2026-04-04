import { useState, useEffect } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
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
    const [viewMode, setViewMode] = useState<'search' | 'leaderboard'>('search');
    const [leaderboard, setLeaderboard] = useState<Player[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState<Player[]>([]);
    const [selectedPlayers, setSelectedPlayers] = useState<Player[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [compareMode, setCompareMode] = useState(false);

    useEffect(() => {
        if (viewMode === 'leaderboard' && leaderboard.length === 0) {
            fetchLeaderboard();
        }
    }, [viewMode, leaderboard.length]);

    const fetchLeaderboard = async () => {
        setIsLoading(true);
        try {
            const res = await fetch(`http://localhost:5000/api/leaderboard`);
            const data = await res.json();
            setLeaderboard(data);
        } catch (err) { console.error(err); } finally { setIsLoading(false); }
    };

    const handleSearch = async (val: string) => {
        setSearchTerm(val);
        if (val.length > 1) {
            const res = await fetch(`http://localhost:5000/api/search-player/${val}`);
            const data = await res.json();
            setSearchResults(data);
        } else { setSearchResults([]); }
    };

    const addPlayer = async (player: Player) => {
        setIsLoading(true);
        setSearchTerm('');
        setSearchResults([]);
        setViewMode('search');
        try {
            const statsRes = await fetch(`http://localhost:5000/api/player-stats/${player.id}`);
            const statsData = await statsRes.json();
            const seasonsRes = await fetch(`http://localhost:5000/api/player-seasons/${player.id}`);
            const seasonsData = await seasonsRes.json();
            setSelectedPlayers(prev => {
                if (prev.find(p => p.id === player.id)) return prev;
                return [...prev, { ...player, ...statsData, seasons: seasonsData }];
            });
        } catch (err) { console.error(err); } finally { setIsLoading(false); }
    };

    const updateSeason = async (playerId: string, year: string) => {
        const res = await fetch(`http://localhost:5000/api/player-stats/${playerId}?season=${year}`);
        const data = await res.json();
        setSelectedPlayers(prev => prev.map(p => p.id === playerId ? { ...p, ...data } : p));
    };

    // Fixed PDF Exporter that accepts a dynamic filename
    const exportPDF = async (filename: string) => {
        const element = document.getElementById('export-container');
        if (!element) {
            console.error("Export container not found!");
            return;
        }

        setIsLoading(true);
        try {
            const canvas = await html2canvas(element, { backgroundColor: '#0f172a', scale: 2 });
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF('p', 'mm', 'a4');
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const imgProps = pdf.getImageProperties(imgData);
            const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
            pdf.save(filename);
        } catch (error) {
            console.error("PDF generation failed:", error);
        } finally {
            setIsLoading(false);
        }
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
            <div className="stat-row" key={label}>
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

    // Helper to format the date for filenames safely
    const getDateString = () => new Date().toLocaleDateString().replace(/\//g, '-');

    return (
        <div className="container">
            <h1 className="title">WNBA <span style={{color: 'var(--wnba-orange)'}}>SCOUT</span></h1>

            <div className="nav-controls" data-html2canvas-ignore="true">
                <div className="view-toggles">
                    <button className={viewMode === 'search' ? 'active' : ''} onClick={() => setViewMode('search')}>Dashboard</button>
                    <button className={viewMode === 'leaderboard' ? 'active' : ''} onClick={() => setViewMode('leaderboard')}>Top 10 EFF</button>
                </div>

                {/* Smart Button Logic: Changes based on the current view */}
                {viewMode === 'leaderboard' ? (
                    <button className="export-btn" onClick={() => exportPDF(`WNBA_Leaderboard_${getDateString()}.pdf`)}>
                        📥 Export Leaderboard
                    </button>
                ) : selectedPlayers.length > 0 ? (
                    <button className="export-btn" onClick={() => exportPDF(`Scout_Report_${getDateString()}.pdf`)}>
                        📥 Export Scout Report
                    </button>
                ) : null}
            </div>

            {isLoading && <div className="loader"></div>}

            {/* The export-container now wraps BOTH views so the PDF tool can always find it */}
            <div id="export-container" style={{ paddingBottom: '20px' }}>

                {viewMode === 'leaderboard' ? (
                    <div className="leaderboard-container">
                        <div className="leaderboard-row leaderboard-header">
                            <div>Rnk</div><div>Player</div><div>EFF</div><div>PPG</div><div>RPG</div><div>APG</div>
                        </div>
                        {leaderboard.map((p, index) => (
                            <div className={`leaderboard-row rank-${index + 1}`} key={p.id} onClick={() => addPlayer(p)}>
                                <div><div className="rank-circle">{index + 1}</div></div>
                                <div><div style={{fontWeight: 800}}>{p.name}</div><div style={{fontSize: '0.8rem', color: '#94a3b8'}}>{p.team}</div></div>
                                <div><span className="eff-badge">{p.efficiency}</span></div>
                                <div style={{fontWeight: 600}}>{p.points}</div>
                                <div style={{fontWeight: 600}}>{p.rebounds}</div>
                                <div style={{fontWeight: 600}}>{p.assists}</div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div>
                        <div className="search-container" data-html2canvas-ignore="true">
                            <input className="search-input" placeholder="Search players..." value={searchTerm} onChange={(e) => handleSearch(e.target.value)} />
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

                        {selectedPlayers.length === 2 && (
                            <div className="compare-btn-container" data-html2canvas-ignore="true">
                                <button className="compare-btn" onClick={() => setCompareMode(!compareMode)}>
                                    {compareMode ? "VIEW INDIVIDUAL CARDS" : "HEAD-TO-HEAD COMPARISON"}
                                </button>
                            </div>
                        )}

                        {compareMode && selectedPlayers.length === 2 ? (
                            <div className="compare-dashboard">
                                <div className="compare-header-names">
                                    <div className="player-identity p1-text"><h3>{selectedPlayers[0].name}</h3><p>{selectedPlayers[0].team}</p></div>
                                    <div className="vs-circle">VS</div>
                                    <div className="player-identity p2-text"><h3>{selectedPlayers[1].name}</h3><p>{selectedPlayers[1].team}</p></div>
                                </div>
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
                                            <div><h2 className="player-name">{player.name}</h2><p className="team-name">{player.team}</p></div>
                                            <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }} data-html2canvas-ignore="true">
                                                <select className="season-dropdown" value={player.season} onChange={(e) => updateSeason(player.id, e.target.value)}>
                                                    {player.seasons?.map(year => (<option key={year} value={year}>{year} Season</option>))}
                                                </select>
                                                <button onClick={() => setSelectedPlayers(selectedPlayers.filter(p => p.id !== player.id))} className="delete-btn">×</button>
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
                )}
            </div>
        </div>
    );
}

export default App;