import assert from "node:assert/strict";
import test from "node:test";
import { calculateStandings } from "@/lib/standings-rules";

test("standings sort by points, goal difference (GD), goals for (GF), then club name", () => {
  const rows = calculateStandings({
    clubs: [
      { id: "e1", clubId: "c1", clubName: "Garuda FC", logoUrl: null },
      { id: "e2", clubId: "c2", clubName: "Elang FC", logoUrl: null },
      { id: "e3", clubId: "c3", clubName: "Bintang FC", logoUrl: null },
      { id: "e4", clubId: "c4", clubName: "Andalas FC", logoUrl: null },
    ],
    matches: [
      // Garuda beats Elang 3-1 (GD +2, GF 3, Pts 3)
      { homeCompetitionClubId: "e1", awayCompetitionClubId: "e2", homeScore: 3, awayScore: 1 },
      // Bintang beats Andalas 2-0 (GD +2, GF 2, Pts 3) -> same Pts & GD as Garuda, lower GF
      { homeCompetitionClubId: "e3", awayCompetitionClubId: "e4", homeScore: 2, awayScore: 0 },
    ],
    winPoints: 3,
    drawPoints: 1,
    lossPoints: 0,
  });

  assert.deepEqual(
    rows.map((r) => [r.position, r.clubName, r.points, r.goalDifference, r.goalsFor, r.goalsAgainst]),
    [
      [1, "Garuda FC", 3, 2, 3, 1],
      [2, "Bintang FC", 3, 2, 2, 0],
      [3, "Elang FC", 0, -2, 1, 3],
      [4, "Andalas FC", 0, -2, 0, 2],
    ],
  );
});

test("standings prioritize goal difference (GD) over goals for (GF)", () => {
  const rows = calculateStandings({
    clubs: [
      { id: "e1", clubId: "c1", clubName: "Klub A", logoUrl: null },
      { id: "e2", clubId: "c2", clubName: "Klub B", logoUrl: null },
      { id: "e3", clubId: "c3", clubName: "Klub C", logoUrl: null },
      { id: "e4", clubId: "c4", clubName: "Klub D", logoUrl: null },
    ],
    matches: [
      // Klub A wins 4-3 (Pts 3, GD +1, GF 4)
      { homeCompetitionClubId: "e1", awayCompetitionClubId: "e3", homeScore: 4, awayScore: 3 },
      // Klub B wins 2-0 (Pts 3, GD +2, GF 2) -> must rank ABOVE Klub A because GD +2 > +1
      { homeCompetitionClubId: "e2", awayCompetitionClubId: "e4", homeScore: 2, awayScore: 0 },
    ],
    winPoints: 3,
    drawPoints: 1,
    lossPoints: 0,
  });

  assert.equal(rows[0].clubName, "Klub B");
  assert.equal(rows[1].clubName, "Klub A");
});

test("standings apply standing_adjustments pointsDelta", () => {
  const rows = calculateStandings({
    clubs: [
      { id: "e1", clubId: "c1", clubName: "Alpha FC", logoUrl: null },
      { id: "e2", clubId: "c2", clubName: "Beta FC", logoUrl: null },
    ],
    matches: [
      { homeCompetitionClubId: "e1", awayCompetitionClubId: "e2", homeScore: 1, awayScore: 0 },
    ],
    adjustments: [
      { competitionClubId: "e1", pointsDelta: -3 },
      { competitionClubId: "e2", pointsDelta: 1 },
    ],
    winPoints: 3,
    drawPoints: 1,
    lossPoints: 0,
  });

  assert.equal(rows[0].clubName, "Beta FC");
  assert.equal(rows[0].points, 1);
  assert.equal(rows[0].adjustmentPoints, 1);
  assert.equal(rows[1].clubName, "Alpha FC");
  assert.equal(rows[1].points, 0);
  assert.equal(rows[1].adjustmentPoints, -3);
});
