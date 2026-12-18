const test = require('node:test');
const assert = require('node:assert/strict');
const { distributeTasks } = require('../src/task-distribution');

test('assigns requested number of tasks per player without duplicates', () => {
	const playerAuths = ['player-1', 'player-2', 'player-3'];
	const tasksPool = [
		{ id: 't1', label: 'Wires', room: 'Electrical', type: 'manual' },
		{ id: 't2', label: 'Shields', room: 'Shields', type: 'manual' },
		{ id: 't3', label: 'Asteroids', room: 'Weapons', type: 'manual' },
		{ id: 't4', label: 'Oxygen', room: 'O2', type: 'manual' },
		{ id: 't5', label: 'Engines', room: 'Reactor', type: 'manual' }
	];

	const { playerTasks, taskProgress } = distributeTasks({
		playerAuths,
		tasksPool,
		impostorAuths: new Set(['player-3']),
		numTasksPerPlayer: 3,
		maxPlayersPerTask: 2
	});

	for (const auth of playerAuths) {
		const assigned = Object.values(playerTasks[auth]);
		assert.equal(assigned.length, 3);

		// Ensure uniqueness per player
		const taskIds = new Set(assigned.map(t => t.id));
		assert.equal(taskIds.size, 3);
	}

	// Crewmates' tasks are in taskProgress (player-1 and player-2: 3 each = 6 total)
	assert.equal(Object.keys(taskProgress).length, 6);
	assert.ok(Object.values(taskProgress).every(val => val === false));

	// Impostor tasks are not in taskProgress
	const impTaskIds = Object.keys(playerTasks['player-3']);
	for (const id of impTaskIds) {
		assert.equal(taskProgress[id], undefined);
	}
});

test('respects maxPlayersPerTask when pool has sufficient tasks', () => {
	const playerAuths = ['p1', 'p2', 'p3', 'p4'];
	const tasksPool = [
		{ id: 't1', label: 'Task 1', room: '', type: 'manual' },
		{ id: 't2', label: 'Task 2', room: '', type: 'manual' },
		{ id: 't3', label: 'Task 3', room: '', type: 'manual' },
		{ id: 't4', label: 'Task 4', room: '', type: 'manual' },
		{ id: 't5', label: 'Task 5', room: '', type: 'manual' },
		{ id: 't6', label: 'Task 6', room: '', type: 'manual' }
	];

	const { assignedCountByTask } = distributeTasks({
		playerAuths,
		tasksPool,
		numTasksPerPlayer: 2,
		maxPlayersPerTask: 2
	});

	for (const count of Object.values(assignedCountByTask)) {
		assert.ok(count <= 2, `Task count was ${count}, expected <= 2`);
	}
});

test('distributes tasks to 25 players without duplicates when capacity allows', () => {
	const playerAuths = Array.from({ length: 25 }, (_, index) => `player-${index}`);
	const tasksPool = Array.from({ length: 100 }, (_, index) => ({
		id: `task-${index}`,
		label: `Task ${index}`,
		room: '',
		type: 'manual'
	}));

	const { playerTasks, taskProgress, assignedCountByTask } = distributeTasks({
		playerAuths,
		tasksPool,
		numTasksPerPlayer: 5,
		maxPlayersPerTask: 2
	});

	for (const auth of playerAuths) {
		const assigned = Object.values(playerTasks[auth]);
		assert.equal(assigned.length, 5);
		assert.equal(new Set(assigned.map(task => task.id)).size, 5);
	}
	assert.equal(Object.keys(taskProgress).length, 125);
	assert.ok(Object.values(assignedCountByTask).every(count => count <= 2));
});

test('gracefully handles empty playerAuths or tasksPool', () => {
	const result1 = distributeTasks({ playerAuths: [], tasksPool: [{ id: '1' }] });
	assert.deepEqual(result1.playerTasks, {});

	const result2 = distributeTasks({ playerAuths: ['p1'], tasksPool: [] });
	assert.deepEqual(result2.playerTasks, {});
});

test('can add a late player while preserving existing task assignments', () => {
	const tasksPool = [
		{ id: 't1', label: 'Task 1', room: '', type: 'manual' },
		{ id: 't2', label: 'Task 2', room: '', type: 'manual' },
		{ id: 't3', label: 'Task 3', room: '', type: 'manual' }
	];

	const initial = distributeTasks({
		playerAuths: ['existing'],
		tasksPool,
		numTasksPerPlayer: 2,
		maxPlayersPerTask: 2
	});
	const existingCounts = Object.create(null);
	for (const task of Object.values(initial.playerTasks.existing)) {
		existingCounts[task.id] = (existingCounts[task.id] || 0) + 1;
	}

	const late = distributeTasks({
		playerAuths: ['late'],
		tasksPool,
		impostorAuths: new Set(),
		numTasksPerPlayer: 2,
		maxPlayersPerTask: 2,
		existingAssignedCountByTask: existingCounts
	});

	assert.equal(Object.keys(late.playerTasks.late).length, 2);
	assert.equal(new Set(Object.values(late.playerTasks.late).map(task => task.id)).size, 2);
});
