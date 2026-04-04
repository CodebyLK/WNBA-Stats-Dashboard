import os
import pyodbc
from flask import Flask, jsonify, request
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
CORS(app)

def get_db_connection():
    server = os.getenv("DB_SERVER")
    database = os.getenv("DB_NAME")
    driver = "{SQL Server}"
    conn_str = (
        f"Driver={driver};"
        f"Server={server};"
        f"Database={database};"
        "Trusted_Connection=yes;"
    )
    return pyodbc.connect(conn_str)

def safe_float(val):
    try:
        return float(val) if val is not None else 0.0
    except (ValueError, TypeError):
        return 0.0

@app.route('/api/search-player/<name>')
def search_player(name):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        query = """
                SELECT DISTINCT TOP 5 p.PLAYER_ID, p.PLAYER_NAME, t.TEAM_NAME
                FROM dbo.Dim_Players p
                         JOIN dbo.Dim_Teams t ON p.TEAM_ID = t.TEAM_ID
                WHERE p.PLAYER_NAME LIKE ? \
                """
        cursor.execute(query, f'%{name}%')
        results = [{"id": str(row[0]).strip(), "name": row[1], "team": row[2]} for row in cursor.fetchall()]
        conn.close()
        return jsonify(results)
    except Exception as e:
        print(f"Search Error: {e}")
        return jsonify([])

# --- NEW LEADERBOARD ROUTE ---
@app.route('/api/leaderboard')
def get_leaderboard():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        # This calculates EFF dynamically for every player and sorts the top 10
        # This calculates EFF dynamically for the CURRENT season only and sorts the top 10
        query = """
                SELECT TOP 10
                    MAX(p.PLAYER_ID), 
                p.PLAYER_NAME, 
                MAX(t.TEAM_NAME),
                (AVG(CAST(s.Points AS FLOAT)) + AVG(CAST(s.Rebounds AS FLOAT)) + AVG(CAST(s.Assists AS FLOAT)) + AVG(CAST(s.Steals AS FLOAT)) + AVG(CAST(s.Blocks AS FLOAT))) - ((AVG(CAST(s.Field_Goals_Attempted AS FLOAT)) - AVG(CAST(s.Field_Goals_Made AS FLOAT))) + AVG(CAST(s.Turnovers AS FLOAT))) as Efficiency,
                AVG(CAST(s.Points AS FLOAT)) as PPG,
                AVG(CAST(s.Rebounds AS FLOAT)) as RPG,
                AVG(CAST(s.Assists AS FLOAT)) as APG
                FROM dbo.Fact_Player_Stats s
                    JOIN dbo.Dim_Players p ON LTRIM(RTRIM(CAST(s.PLAYER_ID AS VARCHAR(50)))) = LTRIM(RTRIM(CAST(p.PLAYER_ID AS VARCHAR(50))))
                    JOIN dbo.Dim_Teams t ON p.TEAM_ID = t.TEAM_ID
                    JOIN dbo.Fact_Games g ON s.GAME_ID = g.GAME_ID
                    JOIN dbo.Dim_Dates d ON g.GAME_DATE = d.GAME_DATE
                WHERE d.Game_Year = (SELECT MAX(Game_Year) FROM dbo.Dim_Dates)
                GROUP BY p.PLAYER_NAME
                ORDER BY Efficiency DESC \
                """
        cursor.execute(query)
        results = []
        for row in cursor.fetchall():
            results.append({
                "id": str(row[0]).strip(),
                "name": row[1],
                "team": row[2],
                "efficiency": f"{row[3]:.1f}" if row[3] else "0.0",
                "points": f"{row[4]:.1f}" if row[4] else "0.0",
                "rebounds": f"{row[5]:.1f}" if row[5] else "0.0",
                "assists": f"{row[6]:.1f}" if row[6] else "0.0"
            })
        conn.close()
        return jsonify(results)
    except Exception as e:
        print(f"Leaderboard Error: {e}")
        return jsonify([])

@app.route('/api/player-seasons/<player_id>')
def get_player_seasons(player_id):
    clean_id = player_id.strip()
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        query = """
                SELECT DISTINCT d.Game_Year
                FROM dbo.Fact_Player_Stats s
                         LEFT JOIN dbo.Fact_Games g ON s.GAME_ID = g.GAME_ID
                         LEFT JOIN dbo.Dim_Dates d ON g.GAME_DATE = d.GAME_DATE
                WHERE LTRIM(RTRIM(CAST(s.PLAYER_ID AS VARCHAR(50)))) = ?
                  AND d.Game_Year IS NOT NULL
                ORDER BY d.Game_Year DESC \
                """
        cursor.execute(query, clean_id)
        seasons = [str(row[0]) for row in cursor.fetchall()]
        conn.close()
        return jsonify(seasons)
    except Exception as e:
        print(f"Seasons Error: {e}")
        return jsonify([])

@app.route('/api/player-stats/<player_id>')
def player_stats(player_id):
    target_season = request.args.get('season')
    clean_id = player_id.strip()

    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        query = """
                SELECT
                    d.Game_Year,
                    AVG(CAST(s.Points AS FLOAT)),
                    AVG(CAST(s.Rebounds AS FLOAT)),
                    AVG(CAST(s.Assists AS FLOAT)),
                    AVG(CAST(s.Steals AS FLOAT)),
                    AVG(CAST(s.Blocks AS FLOAT)),
                    AVG(CAST(s.Three_Pointers_Made AS FLOAT)),
                    COUNT(s.GAME_ID),
                    AVG(CAST(s.Field_Goals_Attempted AS FLOAT)),
                    AVG(CAST(s.Field_Goals_Made AS FLOAT)),
                    AVG(CAST(s.Turnovers AS FLOAT))
                FROM dbo.Fact_Player_Stats s
                         LEFT JOIN dbo.Fact_Games g ON s.GAME_ID = g.GAME_ID
                         LEFT JOIN dbo.Dim_Dates d ON g.GAME_DATE = d.GAME_DATE
                WHERE LTRIM(RTRIM(CAST(s.PLAYER_ID AS VARCHAR(50)))) = ? \
                """

        if target_season and target_season != "undefined":
            cursor.execute(query + " AND d.Game_Year = ? GROUP BY d.Game_Year", (clean_id, target_season))
        else:
            cursor.execute(query + " GROUP BY d.Game_Year ORDER BY d.Game_Year DESC", (clean_id,))

        row = cursor.fetchone()

        if not row:
            conn.close()
            return jsonify({"error": "No stats found"}), 404

        pts, reb, ast = safe_float(row[1]), safe_float(row[2]), safe_float(row[3])
        stl, blk, tpm = safe_float(row[4]), safe_float(row[5]), safe_float(row[6])
        fga, fgm, tov = safe_float(row[8]), safe_float(row[9]), safe_float(row[10])

        eff = (pts + reb + ast + stl + blk) - ((fga - fgm) + tov)

        cursor.execute("""
                       SELECT SUM(Points), SUM(Rebounds), SUM(Assists), COUNT(GAME_ID)
                       FROM dbo.Fact_Player_Stats
                       WHERE LTRIM(RTRIM(CAST(PLAYER_ID AS VARCHAR(50)))) = ?
                       """, clean_id)
        c_row = cursor.fetchone()

        cursor.execute("""
                       SELECT p.PLAYER_NAME, t.TEAM_NAME
                       FROM dbo.Dim_Players p
                                JOIN dbo.Dim_Teams t ON p.TEAM_ID = t.TEAM_ID
                       WHERE LTRIM(RTRIM(CAST(p.PLAYER_ID AS VARCHAR(50)))) = ?
                       """, clean_id)
        info = cursor.fetchone()

        conn.close()

        return jsonify({
            "name": info[0] if info else "Unknown",
            "team": info[1] if info else "WNBA",
            "season": str(row[0]) if row[0] else "Career",
            "points": f"{pts:.1f}",
            "rebounds": f"{reb:.1f}",
            "assists": f"{ast:.1f}",
            "steals": f"{stl:.1f}",
            "blocks": f"{blk:.1f}",
            "tpm": f"{tpm:.1f}",
            "efficiency": f"{eff:.1f}",
            "career": {
                "totalPoints": int(c_row[0]) if c_row and c_row[0] else 0,
                "totalRebs": int(c_row[1]) if c_row and c_row[1] else 0,
                "totalAsts": int(c_row[2]) if c_row and c_row[2] else 0,
                "totalGames": int(c_row[3]) if c_row and c_row[3] else 0
            }
        })
    except Exception as e:
        print(f"Stats Error: {e}")
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)