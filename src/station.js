const crypto = require('node:crypto');

const PAIRING_CODE_TTL_MS = 60 * 1000;
const STATION_SESSION_TTL_MS = 5 * 60 * 1000;
const WIRE_CHALLENGE_TTL_MS = 3 * 60 * 1000;
const MEMORY_COLORS = ['red', 'blue', 'yellow', 'green'];
const ASTEROID_POSITIONS = [[18, 22], [49, 18], [80, 27], [28, 51], [68, 51], [14, 79], [48, 82], [83, 77]];

function createStationAuth({ now = Date.now, generateCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0') } = {}) {
	const pairingCodes = new Map();
	const sessions = new Map();

	function removeExpired() {
		const timestamp = now();
		for (const [code, entry] of pairingCodes) {
			if (entry.expiresAt <= timestamp) pairingCodes.delete(code);
		}
		for (const [hash, entry] of sessions) {
			if (entry.expiresAt <= timestamp) sessions.delete(hash);
		}
	}

	return {
		createPairingCode(playerId) {
			removeExpired();
			for (const [existingCode, entry] of pairingCodes) {
				if (entry.playerId === playerId) pairingCodes.delete(existingCode);
			}
			let code;
			do {
				code = generateCode();
			} while (pairingCodes.has(code));
			const expiresAt = now() + PAIRING_CODE_TTL_MS;
			pairingCodes.set(code, { playerId, expiresAt });
			return { code, expiresAt };
		},
		consumePairingCode(code) {
			removeExpired();
			const entry = pairingCodes.get(code);
			if (!entry) return null;
			pairingCodes.delete(code);
			return entry;
		},
		createSession(playerId, room) {
			removeExpired();
			for (const [hash, entry] of sessions) {
				if (entry.playerId === playerId && entry.room === room) sessions.delete(hash);
			}
			const sessionToken = crypto.randomBytes(32).toString('base64url');
			const expiresAt = now() + STATION_SESSION_TTL_MS;
			const sessionHash = crypto.createHash('sha256').update(sessionToken).digest('hex');
			sessions.set(sessionHash, { playerId, room, expiresAt });
			return { sessionToken, expiresAt };
		},
		getSession(sessionToken, room) {
			removeExpired();
			if (typeof sessionToken !== 'string') return null;
			const sessionHash = crypto.createHash('sha256').update(sessionToken).digest('hex');
			const entry = sessions.get(sessionHash);
			if (!entry || entry.room !== room) return null;
			entry.expiresAt = now() + STATION_SESSION_TTL_MS;
			return entry;
		},
		deleteSession(sessionToken) {
			if (typeof sessionToken !== 'string') return;
			const sessionHash = crypto.createHash('sha256').update(sessionToken).digest('hex');
			sessions.delete(sessionHash);
		},
		clear() {
			pairingCodes.clear();
			sessions.clear();
		}
	};
}

function createWireChallenge() {
	const left = MEMORY_COLORS.slice();
	const right = left.slice();
	for (let index = right.length - 1; index > 0; index -= 1) {
		const swapIndex = crypto.randomInt(index + 1);
		[right[index], right[swapIndex]] = [right[swapIndex], right[index]];
	}
	return {
		challengeId: crypto.randomUUID(),
		game: 'wires',
		left,
		right,
		solution: left.map(color => right.indexOf(color)),
		expiresAt: Date.now() + WIRE_CHALLENGE_TTL_MS
	};
}

function createDigitalChallenge(game) {
	if (game === 'wires') return createWireChallenge();
	if (game === 'memory') {
		const sequence = Array.from({ length: 5 }, () => MEMORY_COLORS[crypto.randomInt(MEMORY_COLORS.length)]);
		return {
			challengeId: crypto.randomUUID(),
			game,
			sequence,
			solution: sequence.slice(),
			expiresAt: Date.now() + WIRE_CHALLENGE_TTL_MS
		};
	}
	if (game === 'asteroids') {
		const positions = ASTEROID_POSITIONS.slice();
		for (let index = positions.length - 1; index > 0; index -= 1) {
			const swapIndex = crypto.randomInt(index + 1);
			[positions[index], positions[swapIndex]] = [positions[swapIndex], positions[index]];
		}
		const targets = positions.map(([x, y]) => ({ id: crypto.randomUUID(), x, y }));
		return {
			challengeId: crypto.randomUUID(),
			game,
			targets,
			solution: targets.map(target => target.id),
			expiresAt: Date.now() + WIRE_CHALLENGE_TTL_MS
		};
	}
	return null;
}

function isCorrectDigitalSolution(challenge, submitted) {
	if (challenge.game === 'wires') {
		return Array.isArray(submitted?.mapping) &&
			submitted.mapping.length === challenge.solution.length &&
			submitted.mapping.every((index, position) =>
				Number.isInteger(index) && index === challenge.solution[position]);
	}
	if (challenge.game === 'memory') {
		return Array.isArray(submitted?.sequence) &&
			submitted.sequence.length === challenge.solution.length &&
			submitted.sequence.every((color, position) => color === challenge.solution[position]);
	}
	if (challenge.game === 'asteroids') {
		return Array.isArray(submitted?.targetIds) &&
			submitted.targetIds.length === challenge.solution.length &&
			new Set(submitted.targetIds).size === challenge.solution.length &&
			challenge.solution.every(targetId => submitted.targetIds.includes(targetId));
	}
	return false;
}

module.exports = {
	createStationAuth,
	createWireChallenge,
	createDigitalChallenge,
	isCorrectDigitalSolution,
	PAIRING_CODE_TTL_MS,
	STATION_SESSION_TTL_MS,
	WIRE_CHALLENGE_TTL_MS
};
