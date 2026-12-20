import urllib.request, re, datetime

def parse_rsssf_page(url, country_code, comp_name, base_tier_4_teams):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            text = resp.read().decode('latin-1', errors='ignore')
    except Exception as e:
        print(f"Error fetching {url}: {e}")
        return []
    
    # Extract match scores
    # RSSSF format typically: TeamA 2-1 TeamB
    matches = []
    # Find lines with dates or match scores
    lines = text.splitlines()
    curr_date = None
    
    # Match patterns like:
    # [Aug 14] or Round 1 or Fecha 1
    # Team A 2-1 Team B
    pattern = re.compile(r'([A-Za-z0-9\.\s]+?)\s+(\d+)\s*-\s*(\d+)\s+([A-Za-z0-9\.\s]+)')
    
    for line in lines:
        line = line.strip()
        # Look for date patterns like [Aug 15] or [15 Aug] or [15/8]
        m_date = re.search(r'\[(\d{1,2})\s+([A-Za-z]{3})\]|\[([A-Za-z]{3})\s+(\d{1,2})\]', line)
        if m_date:
            pass # date extracted if needed
        
        m_score = pattern.search(line)
        if m_score:
            ht = m_score.group(1).strip()
            at = m_score.group(4).strip()
            try:
                hg = int(m_score.group(2))
                ag = int(m_score.group(3))
            except ValueError:
                continue
            
            # Filter noise
            if len(ht) < 3 or len(at) < 3 or hg > 15 or ag > 15:
                continue
            if any(w in ht.lower() for w in ['table', 'round', 'fecha', 'jornada', 'group', 'stadium', 'referee']):
                continue
            if any(w in at.lower() for w in ['table', 'round', 'fecha', 'jornada', 'group', 'stadium', 'referee']):
                continue
                
            matches.append({
                'home_team': ht,
                'away_team': at,
                'goals_home_90': hg,
                'goals_away_90': ag,
                'competition': comp_name,
                'country': country_code
            })
    return matches

urls_ca = [
    ('CRI', 'Liga Promerica', 'http://www.rsssf.org/tablesc/cos2022.html', '2021-22'),
    ('CRI', 'Liga Promerica', 'http://www.rsssf.org/tablesc/cos2023.html', '2022-23'),
    ('CRI', 'Liga Promerica', 'http://www.rsssf.org/tablesc/cos2024.html', '2023-24'),
    ('GTM', 'Liga Nacional GT', 'http://www.rsssf.org/tablesg/guat2022.html', '2021-22'),
    ('GTM', 'Liga Nacional GT', 'http://www.rsssf.org/tablesg/guat2023.html', '2022-23'),
    ('GTM', 'Liga Nacional GT', 'http://www.rsssf.org/tablesg/guat2024.html', '2023-24'),
    ('HND', 'Liga Betcris', 'http://www.rsssf.org/tablesh/hond2022.html', '2021-22'),
    ('HND', 'Liga Betcris', 'http://www.rsssf.org/tablesh/hond2023.html', '2022-23'),
    ('HND', 'Liga Betcris', 'http://www.rsssf.org/tablesh/hond2024.html', '2023-24'),
    ('SLV', 'Primera Division SLV', 'http://www.rsssf.org/tablese/elsal2022.html', '2021-22'),
    ('SLV', 'Primera Division SLV', 'http://www.rsssf.org/tablese/elsal2023.html', '2022-23'),
    ('SLV', 'Primera Division SLV', 'http://www.rsssf.org/tablese/elsal2024.html', '2023-24'),
    ('PAN', 'LPF Panama', 'http://www.rsssf.org/tablesp/panama2022.html', '2021-22'),
    ('PAN', 'LPF Panama', 'http://www.rsssf.org/tablesp/panama2023.html', '2022-23'),
    ('PAN', 'LPF Panama', 'http://www.rsssf.org/tablesp/panama2024.html', '2023-24')
]

total_ca = 0
for code, comp, url, season in urls_ca:
    m_list = parse_rsssf_page(url, code, comp, [])
    print(f"{code} {season} ({comp}): {len(m_list)} matches extracted")
    total_ca += len(m_list)

print(f"Total Central American matches extracted: {total_ca}")
