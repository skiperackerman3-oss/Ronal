import { simulateMatchMinute, createInitialMatchState } from './src/utils/matchEngine';
import { ALL_DATABASE_CLUBS } from './src/data/clubs';
import { getCompleteClubRoster } from './src/utils/players';
import { MatchState } from './src/types';

// Let's create two mock rosters with exact ratings
const clubA = ALL_DATABASE_CLUBS.find(c => c.name === 'Deportivo Saprissa')!;
const clubB = ALL_DATABASE_CLUBS.find(c => c.name === 'LD Alajuelense')!;

// Force roster to have exact XI OVR
const roster85 = getCompleteClubRoster(clubA).map(p => ({...p, rating: 85}));
const roster75 = getCompleteClubRoster(clubB).map(p => ({...p, rating: 75}));

let state = createInitialMatchState(
    { id: 'test_match_1', homeTeam: clubA, awayTeam: clubB, round: 1, stadium: 'Nacional', status: 'PRE_MATCH', leagueId: 'test' },
    roster85, roster75, clubA.id
);

// We need a David match. 10% chance in calculateMatchEfficiencies
// Since it's random, we can force it by setting the flag manually for test,
// or we can just loop until it sets it.
while (state.homeEfficiency > 0 || state.awayEfficiency > 0) {
  state = createInitialMatchState(
      { id: 'test_match_1', homeTeam: clubA, awayTeam: clubB, round: 1, stadium: 'Nacional', status: 'PRE_MATCH', leagueId: 'test' },
      roster85, roster75, clubA.id
  );
}

// Log initial state (negative efficiencies = david match)
console.log("Initial Efficiencies:", state.homeEfficiency, state.awayEfficiency);

// Simulate minute 1
const stateMin1 = simulateMatchMinute(state);
// Efficiencies should be positive and modified!
// Home (85) vs Away (75). Home is Favorite, Away is Underdog.
// So Home Efficiency should be 0.75 * raw, Away should be 1.35 * raw
console.log("Min 1 Efficiencies inside simulate function are NOT exposed, but wait, the simulate function doesn't update the state.homeEfficiency field with the David multiplier, it just uses it locally.");
// Ah, simulateMatchMinute does not return homeEfficiency. It's not in the return object? Wait.
// "return { ...state, minute: nextMinute, ... }"
// So it preserves the negative efficiency in state? Yes!
console.log("Min 1 State Eff:", stateMin1.homeEfficiency, stateMin1.awayEfficiency);

// But we want to test if it identifies correctly.
// Let's just create a custom script that copies the logic to verify.
