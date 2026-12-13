const test = require('node:test');
const assert = require('node:assert/strict');
const {
	createStationAuth,
	createWireChallenge,
	createDigitalChallenge,
	isCorrectDigitalSolution,
	STATION_SESSION_TTL_MS
} = require('../src/station');

test('pairing codes can only be consumed once and expire', () => {
	let now = 1000;
	const auth = createStationAuth({
		now: () => now,
		generateCode: () => '012345'
	});

	const pairing = auth.createPairingCode('player-1');
	assert.equal(auth.consumePairingCode(pairing.code).playerId, 'player-1');
	assert.equal(auth.consumePairingCode(pairing.code), null);

	const expired = auth.createPairingCode('player-2');
	now = expired.expiresAt;
	assert.equal(auth.consumePairingCode(expired.code), null);
});

test('station sessions are restricted to their room and expire', () => {
	let now = 1000;
	const auth = createStationAuth({ now: () => now });
	const { sessionToken } = auth.createSession('player-1', 'Kitchen');

	assert.equal(auth.getSession(sessionToken, 'Kitchen').playerId, 'player-1');
	assert.equal(auth.getSession(sessionToken, 'Bedroom'), null);
	now += STATION_SESSION_TTL_MS + 1;
	assert.equal(auth.getSession(sessionToken, 'Kitchen'), null);
});

test('wire challenges have a unique valid solution and reject incorrect connections', () => {
	const challenge = createWireChallenge();

	assert.equal(new Set(challenge.right).size, challenge.left.length);
	assert.equal(challenge.solution.length, challenge.left.length);
	assert.ok(isCorrectDigitalSolution(challenge, { mapping: challenge.solution.slice() }));
	assert.ok(!isCorrectDigitalSolution(challenge, { mapping: challenge.solution.map(() => 0) }));
});

test('memory and asteroid challenges verify complete solutions', () => {
	const memory = createDigitalChallenge('memory');
	assert.ok(isCorrectDigitalSolution(memory, { sequence: memory.solution.slice() }));
	assert.ok(!isCorrectDigitalSolution(memory, { sequence: memory.solution.slice(1) }));

	const asteroids = createDigitalChallenge('asteroids');
	assert.equal(asteroids.targets.length, 8);
	assert.ok(isCorrectDigitalSolution(asteroids, { targetIds: asteroids.solution.slice() }));
	assert.ok(!isCorrectDigitalSolution(asteroids, { targetIds: asteroids.solution.slice(1) }));
	assert.ok(!isCorrectDigitalSolution(asteroids, { targetIds: asteroids.solution.map(() => asteroids.solution[0]) }));
});
