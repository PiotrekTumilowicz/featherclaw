/** Ile osób idzie na misję N (0–4) przy danej liczbie graczy. */
export function missionSize(playerCount: number, missionIndex: number): number {
  const table: Record<number, number[]> = {
    5: [2, 3, 2, 3, 3],
    6: [2, 3, 4, 3, 4],
    7: [2, 3, 3, 4, 4],
    8: [3, 4, 4, 5, 5],
    9: [3, 4, 4, 5, 5],
    10: [3, 4, 4, 5, 5],
  };
  const row = table[playerCount];
  if (!row) throw new Error(`No mission sizes for ${playerCount}`);
  const size = row[missionIndex];
  if (size === undefined) throw new Error(`Bad mission index ${missionIndex}`);
  return size;
}
