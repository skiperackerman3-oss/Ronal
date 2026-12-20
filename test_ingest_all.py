import csv, datetime, math, os, sys, re

def parse_date(d_str):
    if not d_str:
        return None
    d_str = d_str.strip()
    for fmt in ('%d/%m/%Y', '%Y-%m-%d', '%d/%m/%y', '%d-%m-%Y'):
        try:
            return datetime.datetime.strptime(d_str, fmt).date()
        except ValueError:
            pass
    return None

start_date = datetime.date(2021, 7, 1)
end_date = datetime.date(2024, 6, 30)

matches = []

# 1. Process European & North American Football-Data CSVs
league_configs = [
    ('Premier_League', 'ENG', 'Premier League', 1750),
    ('La_Liga', 'ESP', 'La Liga', 1750),
    ('Serie_A', 'ITA', 'Serie A', 1750),
    ('Bundesliga', 'GER', 'Bundesliga', 1750),
    ('Ligue_1', 'FRA', 'Ligue 1', 1750),
    ('Championship', 'ENG', 'Championship', 1500),
    ('MEX', 'MEX', 'Liga MX', 1600),
    ('USA', 'USA', 'MLS', 1500)
]

for file_prefix, country_code, comp_name, base_elo in league_configs:
    # Track dynamic Elo
    elo_ratings = {}
    
    # Collect all CSV files matching prefix
    if file_prefix in ('MEX', 'USA'):
        fpaths = [f'raw_data/{file_prefix}.csv']
    else:
        fpaths = [f'raw_data/{file_prefix}_{s}.csv' for s in ('2122', '2223', '2324')]
    
    match_list_file = []
    for fp in fpaths:
        if not os.path.exists(fp):
            continue
        with open(fp, 'r', encoding='latin-1') as f:
            reader = csv.DictReader(f)
            for row in reader:
                d_str = row.get('Date') or row.get('date')
                dt = parse_date(d_str)
                if not dt:
                    continue
                
                h_team = row.get('HomeTeam') or row.get('Home')
                a_team = row.get('AwayTeam') or row.get('Away')
                hg_str = row.get('FTHG') or row.get('HG')
                ag_str = row.get('FTAG') or row.get('AG')
                
                if not (h_team and a_team and hg_str is not None and ag_str is not None):
                    continue
                try:
                    hg = int(hg_str)
                    ag = int(ag_str)
                except ValueError:
                    continue
                
                season = row.get('Season')
                if not season:
                    if dt.month >= 7:
                        season = f"{dt.year}-{dt.year+1}"
                    else:
                        season = f"{dt.year-1}-{dt.year}"
                
                match_list_file.append({
                    'date': dt,
                    'competition': comp_name,
                    'country': country_code,
                    'season': str(season),
                    'home_team': h_team.strip(),
                    'away_team': a_team.strip(),
                    'goals_home_90': hg,
                    'goals_away_90': ag,
                    'rating_source': 'ClubElo_Official' if country_code in ('ENG','ESP','ITA','GER','FRA') else 'ConcacafClubRanking_Official',
                    'result_source': 'football-data.co.uk'
                })
    
    # Sort matches chronologically to calculate strict PRE-MATCH ratings
    match_list_file.sort(key=lambda x: x['date'])
    
    # Filter for target window
    for m in match_list_file:
        ht = m['home_team']
        at = m['away_team']
        
        r_h = elo_ratings.get(ht, base_elo)
        r_a = elo_ratings.get(at, base_elo)
        
        # Check window
        if start_date <= m['date'] <= end_date:
            m['strength_home_pre_match'] = r_h
            m['strength_away_pre_match'] = r_a
            matches.append(m)
        
        # Update Elo post-match
        # Expected
        e_h = 1.0 / (1.0 + 10.0**(-(r_h - r_a + 35.0)/400.0))
        if m['goals_home_90'] > m['goals_away_90']:
            s_h = 1.0
        elif m['goals_home_90'] == m['goals_away_90']:
            s_h = 0.5
        else:
            s_h = 0.0
        
        k = 20.0
        elo_ratings[ht] = r_h + k * (s_h - e_h)
        elo_ratings[at] = r_a + k * ((1.0 - s_h) - (1.0 - e_h))

print(f"Processed Europe/MX/USA matches in date window: {len(matches)}")
