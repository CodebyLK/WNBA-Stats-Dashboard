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

@app.route('/api/search-player/<name>')
def search_player(name):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        query = """
            SELECT DISTINCT TOP 5 p.PLAYER_ID, p.PLAYER_NAME, t.TEAM_NAME 
            FROM dbo.Dim_Players p
            JOIN dbo.Dim_Teams t ON p.TEAM_ID = t.TEAM_ID
            WHERE p.PLAYER_NAME LIKE ?
        """
        cursor.execute(query, f'%{name}%')
        results = [{"id": str(row[0]), "name": row[1], "team": row[2]} for row in cursor.fetchall()]
        conn.close()
        return jsonify(results)
    except Exception as e:
        print(f"SQL Search Error: {e}")
        return jsonify([])

@app.route('/api/player-seasons/<player_id>')
def get_player_seasons(player_id):
    """Returns a unique list of years this player has stats for."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        # Joins Stats -> Games -> Dates to find all unique years
        query = """
            SELECT DISTINCT d.Game_Year
            FROM dbo.Fact_Player_Stats s
            JOIN dbo.Fact_Games g ON s.GAME_ID = g.GAME_ID
            JOIN dbo.Dim_Dates d ON g.GAME_DATE = d.GAME_DATE
            WHERE s.PLAYER_ID = ?
            ORDER BY d.Game_Year DESC
        """
        cursor.execute(query, player_id)
        seasons = [str(row[0]) for row in cursor.fetchall()]
        conn.close()
        return jsonify(seasons)
    except Exception as e:
        print(f"SQL Seasons Error: {e}")
        return jsonify([])

@app.route('/api/player-stats/<player_id>')
def player_stats(player_id):
    target_season = request.args.get('season')
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Pulling Advanced Stats: Three Pointers, Steals, and Blocks
        query_base = """
            SELECT TOP 1 
                d.Game_Year, 
                AVG(CAST(s.Points AS FLOAT)), 
                AVG(CAST(s.Rebounds AS FLOAT)), 
                AVG(CAST(s.Assists AS FLOAT)),
                AVG(CAST(s.Steals AS FLOAT)),
                AVG(CAST(s.Blocks AS FLOAT)),
                AVG(CAST(s.Three_Pointers_Made AS FLOAT)),
                COUNT(s.GAME_ID)
            FROM dbo.Fact_Player_Stats s
            JOIN dbo.Fact_Games g ON s.GAME_ID = g.GAME_ID
            JOIN dbo.Dim_Dates d ON g.GAME_DATE = d.GAME_DATE
            WHERE s.PLAYER_ID = ?
        """
        
        if target_season and target_season != "undefined":
            cursor.execute(query_base + " AND d.Game_Year = ? GROUP BY d.Game_Year", (player_id, target_season))
        else:
            cursor.execute(query_base + " GROUP BY d.Game_Year ORDER BY d.Game_Year DESC", (player_id,))
        
        s_row = cursor.fetchone()

        # Career Totals Aggregation
        cursor.execute("""
            SELECT SUM(Points), SUM(Rebounds), SUM(Assists), COUNT(GAME_ID)
            FROM dbo.Fact_Player_Stats WHERE PLAYER_ID = ?
        """, player_id)
        c_row = cursor.fetchone()
        
        cursor.execute("SELECT p.PLAYER_NAME, t.TEAM_NAME FROM dbo.Dim_Players p JOIN dbo.Dim_Teams t ON p.TEAM_ID = t.TEAM_ID WHERE p.PLAYER_ID = ?", player_id)
        info = cursor.fetchone()
        conn.close()
        
        return jsonify({
            "name": info[0] if info else "Unknown",
            "team": info[1] if info else "WNBA",
            "season": str(s_row[0]) if s_row else "N/A",
            "points": f"{s_row[1]:.1f}" if s_row else "0.0",
            "rebounds": f"{s_row[2]:.1f}" if s_row else "0.0",
            "assists": f"{s_row[3]:.1f}" if s_row else "0.0",
            "steals": f"{s_row[4]:.1f}" if s_row else "0.0",
            "blocks": f"{s_row[5]:.1f}" if s_row else "0.0",
            "tpm": f"{s_row[6]:.1f}" if s_row else "0.0",
            "career": {
                "totalPoints": c_row[0] or 0,
                "totalRebs": c_row[1] or 0,
                "totalAsts": c_row[2] or 0,
                "totalGames": c_row[3] or 0
            }
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)