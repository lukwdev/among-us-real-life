const crypto = require('crypto');

function getCurrentDayKey(now = Date.now()) {
	return new Date(now).toISOString().slice(0, 10);
}

function getAssignmentCountsForDay(countsByAuth, storedDay, currentDay) {
	return storedDay === currentDay ? countsByAuth : Object.create(null);
}

function selectBalancedImpostors(playerIds, impostorCount, assignmentCountsByAuth, randomInt = crypto.randomInt) {
	const selected = [];
	const counts = Object.fromEntries(playerIds.map(playerId => [
		playerId,
		Number.isFinite(assignmentCountsByAuth[playerId]) ? assignmentCountsByAuth[playerId] : 0
	]));

	while (selected.length < impostorCount && selected.length < playerIds.length) {
		const remaining = playerIds.filter(playerId => !selected.includes(playerId));
		const minimumCount = Math.min(...remaining.map(playerId => counts[playerId]));
		const candidates = remaining.filter(playerId => counts[playerId] === minimumCount);
		const selectedPlayer = candidates[randomInt(candidates.length)];
		selected.push(selectedPlayer);
		counts[selectedPlayer] += 1;
	}

	return selected;
}

module.exports = {
	getCurrentDayKey,
	getAssignmentCountsForDay,
	selectBalancedImpostors
};
