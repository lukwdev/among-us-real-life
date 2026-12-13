const test = require('node:test');
const assert = require('node:assert/strict');
const {
	getCurrentDayKey,
	getAssignmentCountsForDay,
	selectBalancedImpostors
} = require('../src/impostor-fairness');

test('uses UTC calendar days for daily fairness', () => {
	assert.equal(getCurrentDayKey(Date.UTC(2026, 11, 13, 23, 59)), '2026-12-13');
	assert.equal(getCurrentDayKey(Date.UTC(2026, 11, 14)), '2026-12-14');
});

test('keeps assignment counts for the same day and drops prior-day counts', () => {
	const counts = { alice: 2, bob: 1 };

	assert.equal(getAssignmentCountsForDay(counts, '2026-12-13', '2026-12-13'), counts);
	assert.deepEqual(
		getAssignmentCountsForDay(counts, '2026-12-13', '2026-12-14'),
		Object.create(null)
	);
});

test('balances selection using only the supplied current-day counts', () => {
	const selected = selectBalancedImpostors(
		['alice', 'bob', 'charlie'],
		1,
		{ alice: 2, bob: 1, charlie: 0 },
		() => 0
	);

	assert.deepEqual(selected, ['charlie']);
});
