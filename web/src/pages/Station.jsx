import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Alert, Box, Button, Card, CardContent, Chip, Stack, TextField, Typography } from '@mui/material';
import CableIcon from '@mui/icons-material/Cable';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WifiOffIcon from '@mui/icons-material/WifiOff';

const wireColors = {
  red: '#e53935',
  blue: '#1e88e5',
  yellow: '#fdd835',
  green: '#43a047'
};

const demoRoom = 'Demo Room';
const demoTasks = {
  'demo-wires-1': { label: 'Repair the main wires', room: demoRoom, type: 'digital', game: 'wires' },
  'demo-memory-1': { label: 'Repeat the reactor sequence', room: demoRoom, type: 'digital', game: 'memory' },
  'demo-asteroids-1': { label: 'Clear the asteroid field', room: demoRoom, type: 'digital', game: 'asteroids' }
};
const gameLabels = {
  wires: 'Wire repair',
  memory: 'Memory sequence',
  asteroids: 'Asteroids'
};

function shuffle(items) {
  const shuffledItems = items.slice();
  for (let index = shuffledItems.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffledItems[index], shuffledItems[swapIndex]] = [shuffledItems[swapIndex], shuffledItems[index]];
  }
  return shuffledItems;
}

function clearStationSession(setPlayerName, setTasks, setCompleted, setChallenge, sessionRef) {
  sessionRef.current = '';
  setPlayerName('');
  setTasks({});
  setCompleted({});
  setChallenge(null);
}

export default function Station() {
  const demoMode = window.location.pathname === '/station/demo';
  const room = demoMode ? demoRoom : new URLSearchParams(window.location.search).get('room')?.trim() || '';
  const [connected, setConnected] = useState(false);
  const [code, setCode] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [tasks, setTasks] = useState({});
  const [completed, setCompleted] = useState({});
  const [challenge, setChallenge] = useState(null);
  const [selectedLeft, setSelectedLeft] = useState(null);
  const [mapping, setMapping] = useState([]);
  const [memoryPhase, setMemoryPhase] = useState('idle');
  const [memoryFlash, setMemoryFlash] = useState('');
  const [memoryInput, setMemoryInput] = useState([]);
  const [memoryReplayCount, setMemoryReplayCount] = useState(0);
  const [asteroidHits, setAsteroidHits] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const socketRef = useRef(null);
  const sessionRef = useRef('');

  const clearSession = useCallback(() => {
    socketRef.current?.emit('station-logout');
    clearStationSession(setPlayerName, setTasks, setCompleted, setChallenge, sessionRef);
    setCode('');
    setMapping([]);
    setSelectedLeft(null);
  }, []);

  const authenticate = useCallback((payload) => {
    const socket = socketRef.current;
    if (!socket?.connected) {
      setError('Waiting for the server connection. Try again in a moment.');
      return;
    }
    socket.timeout(8000).emit('station-login', { ...payload, room }, (timeoutError, response) => {
      if (timeoutError || !response?.ok) {
        const messages = {
          'invalid-code': 'That code is invalid or has expired. Ask the player to generate a new one.',
          'invalid-room': 'This link is not configured for a tablet task room.',
          'rate-limited': `Too many attempts. Wait ${response?.retryAfterSec ?? 120} seconds.`,
          unavailable: 'The game is not available for tablet tasks right now.',
          'invalid-role': 'This tablet link is invalid.'
        };
        if (payload.sessionToken) {
          clearStationSession(setPlayerName, setTasks, setCompleted, setChallenge, sessionRef);
          setNotice('Your tablet session expired. Ask the player to connect again.');
        }
        setError(timeoutError
          ? 'The server did not respond. Check the connection and try again.'
          : messages[response?.reason] || 'Could not connect this tablet to the player.');
        return;
      }
      sessionRef.current = response.sessionToken;
      setPlayerName(response.playerName);
      setTasks(response.tasks || {});
      setCompleted(response.completed || {});
      setChallenge(null);
      setError('');
      setNotice('');
      setCode('');
    });
  }, [room]);

  useEffect(() => {
    if (demoMode) {
      setConnected(true);
      setPlayerName('Demo player');
      setTasks(demoTasks);
      setCompleted({});
      return undefined;
    }
    if (!room) return undefined;
    const socket = io({
      query: { role: 'STATION' },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      timeout: 20000
    });
    socketRef.current = socket;
    socket.on('connect', () => {
      setConnected(true);
      if (sessionRef.current) authenticate({ sessionToken: sessionRef.current });
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => setConnected(false));
    socket.on('station-completed', (next) => setCompleted(next || {}));
    socket.on('station-locked', () => {
      clearStationSession(setPlayerName, setTasks, setCompleted, setChallenge, sessionRef);
      setNotice('Your tablet session expired. Ask the player to connect again.');
    });
    socket.on('station-ended', () => {
      clearStationSession(setPlayerName, setTasks, setCompleted, setChallenge, sessionRef);
      setNotice('The game ended. This tablet is ready for the next round.');
    });
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [authenticate, demoMode, room]);

  useEffect(() => {
    if (!playerName || demoMode) return undefined;
    let timeout;
    const resetTimer = () => {
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => {
        clearSession();
        setNotice('Tablet session ended after inactivity.');
      }, 2 * 60 * 1000);
    };
    const events = ['pointerdown', 'keydown', 'touchstart'];
    events.forEach((eventName) => window.addEventListener(eventName, resetTimer, { passive: true }));
    resetTimer();
    return () => {
      window.clearTimeout(timeout);
      events.forEach((eventName) => window.removeEventListener(eventName, resetTimer));
    };
  }, [clearSession, demoMode, playerName]);

  useEffect(() => {
    if (!playerName || !('wakeLock' in navigator)) return undefined;
    let wakeLock;
    const requestWakeLock = async () => {
      try {
        wakeLock = await navigator.wakeLock.request('screen');
      } catch (wakeLockError) {
        console.debug('Tablet screen wake lock unavailable:', wakeLockError);
      }
    };
    void requestWakeLock();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void requestWakeLock();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      wakeLock?.release().catch(() => {});
    };
  }, [playerName]);

  useEffect(() => {
    if (challenge?.game !== 'memory') {
      setMemoryPhase('idle');
      setMemoryFlash('');
      return undefined;
    }
    let cancelled = false;
    const timers = [];
    let index = 0;
    const sequence = challenge.sequence;
    setMemoryPhase('showing');
    setMemoryInput([]);
    const showNext = () => {
      if (cancelled) return;
      if (index >= sequence.length) {
        setMemoryFlash('');
        setMemoryPhase('input');
        return;
      }
      setMemoryFlash(sequence[index]);
      timers.push(window.setTimeout(() => {
        setMemoryFlash('');
        timers.push(window.setTimeout(() => {
          index += 1;
          showNext();
        }, 250));
      }, 650));
    };
    timers.push(window.setTimeout(showNext, 500));
    return () => {
      cancelled = true;
      timers.forEach(window.clearTimeout);
    };
  }, [challenge, memoryReplayCount]);

  function startTask(taskId) {
    if (demoMode) {
      const task = demoTasks[taskId];
      if (task.game === 'memory') {
        const colors = Object.keys(wireColors);
        const sequence = Array.from({ length: 5 }, () => colors[Math.floor(Math.random() * colors.length)]);
        setChallenge({ taskId, challengeId: 'demo-memory', game: task.game, sequence, solution: sequence });
      } else if (task.game === 'asteroids') {
        const targets = [
          { id: 'a1', x: 18, y: 22 }, { id: 'a2', x: 49, y: 18 }, { id: 'a3', x: 80, y: 27 },
          { id: 'a4', x: 28, y: 51 }, { id: 'a5', x: 68, y: 51 }, { id: 'a6', x: 14, y: 79 },
          { id: 'a7', x: 48, y: 82 }, { id: 'a8', x: 83, y: 77 }
        ];
        setChallenge({ taskId, challengeId: 'demo-asteroids', game: task.game, targets, solution: targets.map((target) => target.id) });
      } else {
        const left = ['red', 'blue', 'yellow', 'green'];
        const right = shuffle(left);
        setChallenge({
          taskId,
          challengeId: 'demo-wires',
          game: task.game,
          left,
          right,
          solution: left.map((color) => right.indexOf(color))
        });
      }
      setSelectedLeft(null);
      setMapping([null, null, null, null]);
      setMemoryInput([]);
      setMemoryReplayCount(0);
      setAsteroidHits([]);
      setError('');
      return;
    }
    socketRef.current?.timeout(5000).emit('station-start-task', taskId, (timeoutError, response) => {
      if (timeoutError || !response?.ok) {
        setError(timeoutError ? 'The server did not respond. Try again.' : 'This task is no longer available.');
        return;
      }
      setChallenge({ taskId, ...response.challenge });
      setSelectedLeft(null);
      setMapping(response.challenge.left?.map(() => null) || []);
      setMemoryInput([]);
      setMemoryReplayCount(0);
      setAsteroidHits([]);
      setError('');
    });
  }

  function selectWire(rightIndex) {
    if (selectedLeft === null) return;
    setMapping((previous) => {
      const next = [...previous];
      const occupiedBy = next.findIndex((value) => value === rightIndex);
      const previousRight = next[selectedLeft];
      next[selectedLeft] = rightIndex;
      if (occupiedBy !== -1 && occupiedBy !== selectedLeft) next[occupiedBy] = previousRight;
      return next;
    });
    setSelectedLeft(null);
    setError('');
  }

  function finishChallenge() {
    setCompleted((previous) => ({ ...previous, [challenge.taskId]: true }));
    setChallenge(null);
    setMapping([]);
    setMemoryInput([]);
    setAsteroidHits([]);
    setError('');
  }

  function submitDigitalTask(answer) {
    if (!challenge) return;
    if (demoMode) {
      const expected = challenge.solution;
      const submitted = answer.mapping || answer.sequence || answer.targetIds;
      const isCorrect = Array.isArray(submitted) &&
        submitted.length === expected.length &&
        (challenge.game === 'asteroids'
          ? new Set(submitted).size === expected.length && expected.every((value) => submitted.includes(value))
          : submitted.every((value, index) => value === expected[index]));
      if (!isCorrect) {
        if (challenge.game === 'memory') {
          setMemoryInput([]);
          setMemoryReplayCount((count) => count + 1);
          setError('Incorrect sequence. Watch it again.');
        } else if (challenge.game === 'wires') {
          setError('The wires do not match. Correct the connections or reset the wiring, then submit again.');
        } else {
          setError('That was not quite right. Try again.');
        }
        return;
      }
      finishChallenge();
      return;
    }
    socketRef.current?.timeout(5000).emit('station-submit-task', {
      taskId: challenge.taskId,
      challengeId: challenge.challengeId,
      ...answer
    }, (timeoutError, response) => {
      if (timeoutError || !response?.ok) {
        if (response?.reason === 'incorrect' && challenge.game === 'memory') {
          setMemoryInput([]);
          setMemoryReplayCount((count) => count + 1);
        }
        setError(timeoutError ? 'The server did not respond. Try again.'
          : response?.reason === 'incorrect' && challenge.game === 'memory' ? 'Incorrect sequence. Watch it again.'
            : response?.reason === 'incorrect' && challenge.game === 'wires' ? 'The wires do not match. Correct the connections or reset the wiring, then submit again.'
              : response?.reason === 'incorrect' ? 'That was not quite right. Try again.'
              : 'This task is no longer available.');
        return;
      }
      finishChallenge();
    });
  }

  function submitWires() {
    if (!challenge || mapping.some((rightIndex) => rightIndex === null)) return;
    submitDigitalTask({ mapping });
  }

  function submitMemoryColor(color) {
    if (color !== challenge.sequence[memoryInput.length]) {
      setMemoryInput([]);
      setMemoryReplayCount((count) => count + 1);
      setError('Incorrect sequence. Watch it again.');
      return;
    }
    if (memoryInput.length === 0) setError('');
    const next = [...memoryInput, color];
    setMemoryInput(next);
    if (next.length === challenge.sequence.length) submitDigitalTask({ sequence: next });
  }

  function hitAsteroid(targetId) {
    setAsteroidHits((previous) => previous.includes(targetId) ? previous : [...previous, targetId]);
  }

  if (!room) {
    return (
      <Stack spacing={2} sx={{ py: 4, maxWidth: 640, mx: 'auto' }}>
        <Alert severity="error">This tablet link has no room assigned. Open the station link for a specific room from the admin panel.</Alert>
      </Stack>
    );
  }

  return (
    <Stack spacing={2} sx={{ width: '100%', maxWidth: 760, mx: 'auto', py: { xs: 2, sm: 4 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2}>
        <Box sx={{ textAlign: 'left' }}>
          <Typography variant="overline" color="text.secondary">Task station</Typography>
          <Typography variant="h4" fontWeight={800}>{room}</Typography>
        </Box>
        <Chip
          icon={connected ? <CheckCircleIcon /> : <WifiOffIcon />}
          color={connected ? 'success' : 'warning'}
          label={demoMode ? 'Demo preview' : connected ? 'Connected' : 'Connecting…'}
        />
      </Stack>
      {!connected && <Alert severity="warning">Waiting for connection to the game server.</Alert>}
      {demoMode && <Alert severity="info">Demo preview — progress is temporary and is not saved to a game.</Alert>}
      {notice && <Alert severity="info" onClose={() => setNotice('')}>{notice}</Alert>}
      {error && challenge?.game !== 'wires' && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}

      {!playerName ? (
        <Card>
          <CardContent>
            <Stack spacing={2}>
              <Typography variant="h5">Connect to this station</Typography>
              <Typography color="text.secondary">
                On your own device, open the player screen and generate a one-time tablet code.
              </Typography>
              <TextField
                autoFocus
                label="6-digit player code"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                onKeyDown={(event) => event.key === 'Enter' && code.length === 6 && authenticate({ code })}
                inputProps={{ inputMode: 'numeric', maxLength: 6, pattern: '[0-9]*' }}
                fullWidth
              />
              <Button
                variant="contained"
                size="large"
                disabled={!connected || code.length !== 6}
                onClick={() => authenticate({ code })}
              >
                Connect player
              </Button>
            </Stack>
          </CardContent>
        </Card>
      ) : (
        <>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">Tasks for {playerName}</Typography>
            <Button
              color="inherit"
              onClick={() => {
                if (demoMode) {
                  setCompleted({});
                  setChallenge(null);
                  setMapping([]);
                  setSelectedLeft(null);
                  setMemoryInput([]);
                  setAsteroidHits([]);
                  setError('');
                } else {
                  clearSession();
                }
              }}
            >
              {demoMode ? 'Reset demo' : 'Switch player'}
            </Button>
          </Stack>
          {Object.keys(tasks).length === 0 ? (
            <Alert severity="info">You have no digital tasks assigned in this room.</Alert>
          ) : (
            <Stack spacing={1.5}>
              {Object.entries(tasks).map(([taskId, task]) => (
                <Card key={taskId} variant="outlined">
                  <CardContent>
                    <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} spacing={1.5}>
                      <Box sx={{ textAlign: 'left' }}>
                        <Typography fontWeight={700}>{task.label}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          Digital task · {gameLabels[task.game] || 'Task'}
                        </Typography>
                      </Box>
                      <Button
                        variant={completed[taskId] ? 'outlined' : 'contained'}
                        color={completed[taskId] ? 'success' : 'primary'}
                        disabled={!!completed[taskId] || !connected}
                        startIcon={completed[taskId] ? <CheckCircleIcon /> : <CableIcon />}
                        onClick={() => startTask(taskId)}
                      >
                        {completed[taskId] ? 'Completed' : 'Start task'}
                      </Button>
                    </Stack>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          )}

          {challenge?.game === 'wires' && (
            <Card sx={{ bgcolor: '#101923', color: '#f5f7fa', border: '1px solid #344354' }}>
              <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                <Stack spacing={2} alignItems="center">
                  <Box sx={{ width: '100%', maxWidth: 620 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                      <Box>
                        <Typography variant="overline" sx={{ color: '#90a4ae', letterSpacing: 2 }}>Electrical · Panel 04</Typography>
                        <Typography variant="h5" fontWeight={800}>Restore the connections</Typography>
                      </Box>
                      <Chip size="small" label="WIRING" sx={{ bgcolor: '#263442', color: '#cfd8dc', fontWeight: 800, letterSpacing: 1 }} />
                    </Stack>
                    <Typography variant="body2" sx={{ color: '#b0bec5', mb: 2 }}>
                      Connect each colored wire to its matching terminal.
                    </Typography>
                    {error && <Alert severity="error" onClose={() => setError('')} sx={{ mb: 2 }}>{error}</Alert>}
                    <Box sx={{ position: 'relative', p: { xs: 1, sm: 2 }, borderRadius: 2, bgcolor: '#18232f', border: '1px solid #344354' }}>
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 0 }}
                      >
                        {mapping.map((rightIndex, leftIndex) => rightIndex !== null && (
                          <path
                            key={`wire-${leftIndex}`}
                            d={`M 42 ${(leftIndex + 0.5) * 25} C 50 ${(leftIndex + 0.5) * 25}, 50 ${(rightIndex + 0.5) * 25}, 58 ${(rightIndex + 0.5) * 25}`}
                            fill="none"
                            stroke={wireColors[challenge.left[leftIndex]]}
                            strokeWidth="2"
                            strokeLinecap="round"
                            opacity="0.9"
                          />
                        ))}
                      </svg>
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 64px minmax(0, 1fr)', gap: { xs: 0.5, sm: 1 }, position: 'relative', zIndex: 1 }}>
                        <Stack spacing={1}>
                          <Typography variant="caption" sx={{ color: '#90a4ae', textAlign: 'left', px: 1 }}>SOURCE</Typography>
                          {challenge.left.map((color, index) => (
                            <Button
                              key={`left-${color}`}
                              variant="outlined"
                              onClick={() => { setSelectedLeft(index); setError(''); }}
                              sx={{
                                justifyContent: 'flex-start',
                                gap: 1,
                                color: '#eceff1',
                                borderColor: selectedLeft === index ? wireColors[color] : '#455563',
                                borderWidth: selectedLeft === index ? 2 : 1,
                                bgcolor: selectedLeft === index ? '#263442' : '#202c38',
                                minHeight: 58,
                                px: { xs: 0.75, sm: 1.5 },
                                '&:hover': { borderColor: wireColors[color], bgcolor: '#293846' }
                              }}
                            >
                              <Box sx={{ width: 18, height: 18, flexShrink: 0, borderRadius: '50%', bgcolor: wireColors[color], boxShadow: `0 0 10px ${wireColors[color]}` }} />
                              <Typography variant="caption" noWrap sx={{ color: '#cfd8dc' }}>
                                {mapping[index] === null ? 'Wire' : 'Linked'}
                              </Typography>
                            </Button>
                          ))}
                        </Stack>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Typography variant="caption" sx={{ color: '#607d8b', writingMode: 'vertical-rl', letterSpacing: 2 }}>ROUTE</Typography>
                        </Box>
                        <Stack spacing={1}>
                          <Typography variant="caption" sx={{ color: '#90a4ae', textAlign: 'right', px: 1 }}>TERMINALS</Typography>
                          {challenge.right.map((color, index) => {
                            const connectedIndex = mapping.indexOf(index);
                            return (
                          <Button
                            key={`right-${color}`}
                            variant="outlined"
                            disabled={selectedLeft === null}
                            onClick={() => selectWire(index)}
                            sx={{
                              justifyContent: 'flex-end',
                              gap: 1,
                              color: '#eceff1',
                              borderColor: connectedIndex !== -1 ? wireColors[color] : '#455563',
                              bgcolor: connectedIndex !== -1 ? '#263442' : '#202c38',
                              minHeight: 58,
                              px: { xs: 0.75, sm: 1.5 },
                              '&:hover': { borderColor: wireColors[color], bgcolor: '#293846' },
                              '&.Mui-disabled': { color: '#eceff1', borderColor: connectedIndex !== -1 ? wireColors[color] : '#455563' }
                            }}
                          >
                            <Typography variant="caption" noWrap sx={{ color: '#cfd8dc' }}>
                              {connectedIndex === -1 ? 'Terminal' : 'Linked'}
                            </Typography>
                            <Box sx={{ width: 18, height: 18, flexShrink: 0, borderRadius: '50%', bgcolor: wireColors[color], boxShadow: `0 0 10px ${wireColors[color]}` }} />
                          </Button>
                            );
                          })}
                        </Stack>
                      </Box>
                    </Box>
                  </Box>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ width: '100%', maxWidth: 620 }}>
                    <Button
                      fullWidth
                      variant="outlined"
                      onClick={() => {
                        setMapping(challenge.left.map(() => null));
                        setSelectedLeft(null);
                        setError('');
                      }}
                    >
                      Reset wiring
                    </Button>
                    <Button fullWidth variant="outlined" onClick={() => { setChallenge(null); setMapping([]); }}>
                      Cancel
                    </Button>
                    <Button
                      fullWidth
                      variant="contained"
                      disabled={mapping.some((rightIndex) => rightIndex === null)}
                      onClick={submitWires}
                    >
                      Submit repair
                    </Button>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          )}

          {challenge?.game === 'memory' && (
            <Card sx={{ bgcolor: '#101923', color: '#f5f7fa', border: '1px solid #344354' }}>
              <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                <Stack spacing={2} alignItems="center">
                  <Box sx={{ width: '100%', maxWidth: 480 }}>
                    <Typography variant="overline" sx={{ color: '#90a4ae', letterSpacing: 2 }}>Reactor · Sequence console</Typography>
                    <Typography variant="h5" fontWeight={800}>Memorize the pattern</Typography>
                    <Typography variant="body2" sx={{ color: '#b0bec5', mt: 0.5 }}>
                      {memoryPhase === 'showing' ? 'Watch the lights, then repeat the sequence.' : `Repeat each light in order · ${memoryInput.length} / ${challenge.sequence.length}`}
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={0.75} aria-label={`${memoryInput.length} of ${challenge.sequence.length} inputs`}>
                    {challenge.sequence.map((_, index) => (
                      <Box
                        key={`step-${index}`}
                        sx={{
                          width: 28,
                          height: 6,
                          borderRadius: 4,
                          bgcolor: index < memoryInput.length ? '#80cbc4' : '#344354'
                        }}
                      />
                    ))}
                  </Stack>
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(118px, 1fr))', gap: 1.5, width: '100%', maxWidth: 380, p: 1.5, borderRadius: 3, bgcolor: '#18232f', border: '1px solid #344354' }}>
                    {Object.entries(wireColors).map(([color, background]) => {
                      const isLit = memoryFlash === color;
                      return (
                        <Button
                          key={color}
                          aria-label={`${color} memory pad`}
                          disabled={memoryPhase !== 'input'}
                          onClick={() => submitMemoryColor(color)}
                          sx={{
                            minHeight: 104,
                            borderRadius: 2.5,
                            border: '2px solid',
                            borderColor: isLit ? '#fff' : `${background}88`,
                            bgcolor: isLit ? background : '#202c38',
                            color: isLit ? (color === 'yellow' ? '#111' : '#fff') : background,
                            boxShadow: isLit ? `0 0 28px ${background}bb` : 'inset 0 0 18px #0005',
                            transform: isLit ? 'scale(1.04)' : 'scale(1)',
                            transition: 'all 120ms ease',
                            '&:hover': { bgcolor: background, color: color === 'yellow' ? '#111' : '#fff', boxShadow: `0 0 20px ${background}99` },
                            '&.Mui-disabled': { color: `${background}99`, borderColor: `${background}55`, bgcolor: '#202c38' }
                          }}
                        >
                          <Stack alignItems="center" spacing={0.75}>
                            <Box sx={{ width: 20, height: 20, borderRadius: '50%', bgcolor: isLit ? '#fff' : background, boxShadow: `0 0 ${isLit ? 20 : 8}px ${background}` }} />
                            <Typography variant="caption" fontWeight={800} letterSpacing={1}>{color.toUpperCase()}</Typography>
                          </Stack>
                        </Button>
                      );
                    })}
                  </Box>
                  <Button variant="outlined" onClick={() => { setChallenge(null); setMemoryInput([]); }}>
                    Cancel
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          )}

          {challenge?.game === 'asteroids' && (
            <Card>
              <CardContent>
                <Stack spacing={2} alignItems="center">
                  <Typography variant="h5" fontWeight={800}>Clear the asteroid field</Typography>
                  <Typography color="text.secondary">
                    Tap every asteroid to destroy it · {asteroidHits.length} / {challenge.targets.length}
                  </Typography>
                  <Box
                    sx={{
                      position: 'relative',
                      width: '100%',
                      height: { xs: 300, sm: 380 },
                      overflow: 'hidden',
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor: '#08111f',
                      backgroundImage: 'radial-gradient(circle at 20% 30%, #ffffff55 1px, transparent 2px), radial-gradient(circle at 70% 65%, #ffffff44 1px, transparent 2px), radial-gradient(circle at 45% 80%, #ffffff33 1px, transparent 2px)'
                    }}
                  >
                    {challenge.targets.filter((target) => !asteroidHits.includes(target.id)).map((target, index) => (
                      <Button
                        key={target.id}
                        aria-label={`Shoot asteroid ${index + 1}`}
                        onClick={() => hitAsteroid(target.id)}
                        sx={{
                          position: 'absolute',
                          left: `${target.x}%`,
                          top: `${target.y}%`,
                          transform: 'translate(-50%, -50%)',
                          minWidth: 54,
                          width: 64,
                          height: 64,
                          borderRadius: '50%',
                          border: '2px solid #b0bec5',
                          color: 'common.white',
                          bgcolor: '#546e7a',
                          fontSize: 28,
                          '&:hover': { bgcolor: '#78909c', transform: 'translate(-50%, -50%) scale(1.08)' }
                        }}
                      >
                        ✦
                      </Button>
                    ))}
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ width: '100%', maxWidth: 520 }}>
                    <Button fullWidth variant="outlined" onClick={() => { setChallenge(null); setAsteroidHits([]); }}>
                      Cancel
                    </Button>
                    <Button
                      fullWidth
                      variant="contained"
                      disabled={asteroidHits.length !== challenge.targets.length}
                      onClick={() => submitDigitalTask({ targetIds: asteroidHits })}
                    >
                      Submit repair
                    </Button>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </Stack>
  );
}
