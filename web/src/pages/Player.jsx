import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Link as RouterLink } from 'react-router-dom';
import {
  Alert, Box, Button, Card, CardContent, Checkbox, FormControlLabel,
  IconButton, LinearProgress, List, ListItem, ListItemText, Snackbar, Stack,
  TextField, Tooltip, Typography, Dialog, DialogContent, Chip, Radio, Divider,
  Avatar
} from '@mui/material';
import MapIcon from '@mui/icons-material/Map';
import CampaignIcon from '@mui/icons-material/Campaign';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import HowToVoteIcon from '@mui/icons-material/HowToVote';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import VolumeOffIcon from '@mui/icons-material/VolumeOff';

function WinnerSnackbar({ winner, onClose }) {
  if (!winner) return null;
  const winnerName = winner === 'crewmates' ? 'Crewmates' : 'Impostors';
  return (
    <Snackbar open autoHideDuration={6000} onClose={onClose} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
      <Alert onClose={onClose} severity={winner === 'crewmates' ? 'success' : 'error'} variant="filled">
        {winnerName} win!
      </Alert>
    </Snackbar>
  );
}

function OfflineBanner({ isConnected }) {
  if (isConnected) return null;
  return (
    <Box
      sx={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: (theme) => theme.zIndex.snackbar + 10,
        boxShadow: 6
      }}
    >
      <Alert
        severity="error"
        variant="filled"
        icon={<WifiOffIcon />}
        sx={{
          borderRadius: 0,
          justifyContent: 'center',
          alignItems: 'center',
          fontWeight: 600,
          py: 0.75
        }}
      >
        Connection lost. Reconnecting…
      </Alert>
    </Box>
  );
}

function MeetingOverlay({
  open,
  caller,
  players,
  authId,
  isDead,
  meetingPhase,
  meetingPhaseEndMs,
  voteCount,
  hasVoted,
  selectedTarget,
  onSelectTarget,
  onConfirmVote,
  results
}) {
  const participants = (players || []).filter((p) => p.inGame !== false);
  const living = participants.filter((p) => p.alive !== false);
  const dead = participants.filter((p) => p.alive === false);
  const phaseLabel = meetingPhase === 'discussion' ? 'Discussion' : meetingPhase === 'voting' ? 'Voting' : 'Results';
  const [phaseNow, setPhaseNow] = useState(Date.now());
  useEffect(() => {
    if (!open || !meetingPhaseEndMs) return undefined;
    const timer = window.setInterval(() => setPhaseNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [open, meetingPhaseEndMs]);
  const phaseRemaining = meetingPhaseEndMs ? Math.max(0, Math.ceil((meetingPhaseEndMs - phaseNow) / 1000)) : 0;

  if (!open) return null;

  const isReport = caller?.type === 'report';

  return (
    <Dialog
      open={open}
      fullScreen
      sx={{ zIndex: (theme) => theme.zIndex.drawer + 5 }}
      PaperProps={{
        sx: {
          bgcolor: 'background.default',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          overflowY: 'auto',
          p: { xs: 1.5, sm: 3 }
        }
      }}
    >
      <Box sx={{ width: '100%', maxWidth: 580, my: 'auto', py: 2 }}>

        {/* Header Banner */}
        <Card
          elevation={4}
          sx={{
            mb: 2.5,
            borderLeft: '4px solid',
            borderLeftColor: isReport ? 'error.main' : 'warning.main'
          }}
        >
          <CardContent>
            <Stack spacing={0.5} alignItems="center">
              {isReport
                ? <WarningAmberIcon color="error" sx={{ fontSize: 40 }} />
                : <CampaignIcon color="warning" sx={{ fontSize: 40 }} />}
              <Typography variant="h5" fontWeight={800} letterSpacing={1}>
                {isReport ? 'DEAD BODY REPORTED!' : 'EMERGENCY MEETING!'}
              </Typography>
              {caller?.name && (
                <Typography variant="subtitle1" color="text.secondary">
                  {isReport ? `Reported by ${caller.name}` : `Called by ${caller.name}`}
                </Typography>
              )}
              <Chip
                size="small"
                icon={<HowToVoteIcon />}
                label={
                  results
                    ? 'Voting Concluded'
                    : `Votes Cast: ${voteCount} / ${living.length}`
                }
                color={results ? 'success' : 'default'}
                variant="outlined"
                sx={{ mt: 0.5 }}
              />
              {!results && (
                <Typography variant="body2" color="text.secondary">
                  {phaseLabel} · {phaseRemaining}s remaining
                </Typography>
              )}
            </Stack>
          </CardContent>
        </Card>

        {/* Voting Results View */}
        {results ? (
          <Stack spacing={2}>
            {/* Ejection Announcement */}
            <Alert
              severity={results.ejected ? 'error' : 'info'}
              variant="filled"
              sx={{ borderRadius: 1 }}
            >
              <Typography fontWeight={700}>
                {results.ejected
                  ? `${results.ejectedName} was ejected (${results.ejectedRole || 'Crewmate'}) with ${results.ejectedVotes} ${results.ejectedVotes === 1 ? 'vote' : 'votes'}.`
                  : 'No one was ejected. (Tie or Skipped)'}
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.5, opacity: 0.85 }}>
                Waiting for the admin to continue the game…
              </Typography>
            </Alert>

            {/* Vote Breakdown */}
            <Card elevation={2}>
              <CardContent>
                <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                  {results.voteDetails ? 'Vote Breakdown' : 'Anonymous Vote Breakdown'}
                </Typography>
                <Divider sx={{ mb: 1.5 }} />
                <Stack spacing={1}>
                  {/* Skip row */}
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.5 }}>
                    <Typography variant="body2" color="text.secondary" fontWeight={500}>
                      Skip Vote
                    </Typography>
                    <Chip size="small" label={`${results.tallies?.['skip'] || 0}`} variant="outlined" />
                  </Stack>
                  <Divider />
                  {/* Player rows */}
                  {living.map((candidate) => {
                    const tally = results.tallies?.[candidate.id] || 0;
                    const isEjected = results.ejected === candidate.id;
                    return (
                      <Box key={candidate.id}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.5 }}>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Avatar sx={{ width: 28, height: 28, fontSize: 13, bgcolor: isEjected ? 'error.dark' : 'action.selected' }}>
                              {candidate.name.charAt(0).toUpperCase()}
                            </Avatar>
                            <Typography variant="body2" fontWeight={isEjected ? 700 : 500}>
                              {candidate.name}{isEjected ? ' 💀' : ''}
                            </Typography>
                          </Stack>
                          <Chip
                            size="small"
                            label={`${tally} ${tally === 1 ? 'vote' : 'votes'}`}
                            color={isEjected ? 'error' : tally > 0 ? 'primary' : 'default'}
                            variant={isEjected ? 'filled' : 'outlined'}
                          />
                        </Stack>
                      </Box>
                    );
                  })}
                  {results.ejected && !living.some((candidate) => candidate.id === results.ejected) && (
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.5 }}>
                      <Typography variant="body2" fontWeight={700}>
                        {results.ejectedName} 💀
                      </Typography>
                      <Chip
                        size="small"
                        label={`${results.ejectedVotes} ${results.ejectedVotes === 1 ? 'vote' : 'votes'}`}
                        color="error"
                      />
                    </Stack>
                  )}
                  {results.voteDetails && (
                    <>
                      <Divider />
                      <Typography variant="subtitle2" fontWeight={700}>Individual votes</Typography>
                      {results.voteDetails.map((vote, index) => (
                        <Typography key={`${vote.voterName}-${index}`} variant="body2" color="text.secondary">
                          {vote.voterName} → {vote.targetName}
                        </Typography>
                      ))}
                    </>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        ) : (
          /* Active Voting View */
          <Stack spacing={2}>
            {/* Status alert */}
            <Alert
              severity={isDead ? 'warning' : hasVoted ? 'info' : 'success'}
              variant={isDead || hasVoted ? 'outlined' : 'filled'}
            >
              {isDead
                ? 'You have been eliminated. Ghosts cannot vote.'
                : meetingPhase === 'discussion'
                ? 'Discuss who might be the Impostor. Voting will open when the timer ends.'
                : hasVoted
                ? 'Your vote has been recorded. Waiting for others…'
                : 'Select a player to eject or vote to skip.'}
            </Alert>

            {/* Living Players */}
            <Typography variant="overline" color="text.secondary">
              Players — {living.length} alive
            </Typography>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
              {living.map((player) => {
                const isSelected = selectedTarget === player.id;
                const isSelf = player.id === authId;
                const canVote = meetingPhase === 'voting' && !hasVoted && !isDead;

                return (
                  <Card
                    key={player.id}
                    onClick={() => { if (canVote) onSelectTarget(player.id); }}
                    elevation={isSelected ? 6 : 1}
                    sx={{
                      cursor: canVote ? 'pointer' : 'default',
                      borderLeft: '3px solid',
                      borderLeftColor: isSelected ? 'primary.main' : 'divider',
                      bgcolor: isSelected ? 'action.selected' : 'background.paper',
                      transition: 'border-color 0.15s, background-color 0.15s',
                      '&:hover': canVote ? { borderLeftColor: 'primary.main', bgcolor: 'action.hover' } : {}
                    }}
                  >
                    <CardContent sx={{ py: '10px !important' }}>
                      <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between">
                        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0, flex: 1 }}>
                          <Avatar
                            sx={{
                              width: 34,
                              height: 34,
                              bgcolor: isSelf ? 'secondary.dark' : 'primary.dark',
                              fontSize: 15,
                              fontWeight: 700
                            }}
                          >
                            {player.name.charAt(0).toUpperCase()}
                          </Avatar>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" fontWeight={700} noWrap>
                              {player.name}
                            </Typography>
                            {isSelf && (
                              <Typography variant="caption" color="secondary.main" sx={{ display: 'block', lineHeight: 1 }}>
                                (You)
                              </Typography>
                            )}
                          </Box>
                        </Stack>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          {canVote && (
                            <Radio
                              checked={isSelected}
                              value={player.id}
                              size="small"
                              color="primary"
                              sx={{ p: 0.25 }}
                            />
                          )}
                        </Stack>
                      </Stack>
                    </CardContent>
                  </Card>
                );
              })}
            </Box>

            {/* Skip Vote Card */}
            <Card
              onClick={() => { if (meetingPhase === 'voting' && !hasVoted && !isDead) onSelectTarget('skip'); }}
              elevation={selectedTarget === 'skip' ? 6 : 1}
              sx={{
                cursor: meetingPhase === 'voting' && !hasVoted && !isDead ? 'pointer' : 'default',
                borderLeft: '3px solid',
                borderLeftColor: selectedTarget === 'skip' ? 'secondary.main' : 'divider',
                bgcolor: selectedTarget === 'skip' ? 'action.selected' : 'background.paper',
                transition: 'border-color 0.15s, background-color 0.15s',
                '&:hover': meetingPhase === 'voting' && !hasVoted && !isDead ? { borderLeftColor: 'secondary.main', bgcolor: 'action.hover' } : {}
              }}
            >
              <CardContent sx={{ py: '10px !important' }}>
                <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between">
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <Avatar sx={{ width: 34, height: 34, bgcolor: 'action.selected', fontSize: 18 }}>⏭</Avatar>
                    <Box>
                      <Typography variant="body2" fontWeight={700}>Skip Vote</Typography>
                      <Typography variant="caption" color="text.secondary">Don't eject anyone this round</Typography>
                    </Box>
                  </Stack>
                  {meetingPhase === 'voting' && !hasVoted && !isDead && (
                    <Radio
                      checked={selectedTarget === 'skip'}
                      value="skip"
                      size="small"
                      color="secondary"
                      sx={{ p: 0.25 }}
                    />
                  )}
                </Stack>
              </CardContent>
            </Card>

            {/* Eliminated Players */}
            {dead.length > 0 && (
              <>
                <Divider />
                <Typography variant="overline" color="error">
                  Eliminated — {dead.length}
                </Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {dead.map((player) => (
                    <Chip
                      key={player.id}
                      label={`💀 ${player.name}`}
                      size="small"
                      color="error"
                      variant="outlined"
                      sx={{ opacity: 0.7, textDecoration: 'line-through' }}
                    />
                  ))}
                </Stack>
              </>
            )}

            {/* Sticky confirm button */}
            {meetingPhase === 'voting' && !hasVoted && !isDead && (
              <Box sx={{ position: 'sticky', bottom: 0, pt: 2, pb: 1, bgcolor: 'background.default', zIndex: 1 }}>
                <Button
                  variant="contained"
                  color={selectedTarget === 'skip' ? 'secondary' : 'primary'}
                  size="large"
                  fullWidth
                  disabled={!selectedTarget}
                  onClick={onConfirmVote}
                  sx={{ py: 1.5, fontWeight: 800, fontSize: '1rem' }}
                >
                  {selectedTarget === 'skip'
                    ? 'Confirm — Skip Vote'
                    : selectedTarget
                    ? `Vote to Eject ${(players || []).find((p) => p.id === selectedTarget)?.name || 'Player'}`
                    : 'Select a Player or Skip'}
                </Button>
              </Box>
            )}
          </Stack>
        )}
      </Box>
    </Dialog>
  );
}

function decodeVapidKey(key) {
  const padding = '='.repeat((4 - (key.length % 4)) % 4);
  const base64 = (key + padding).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(window.atob(base64), (character) => character.charCodeAt(0));
}

export default function Player() {
  const [tasks, setTasks] = useState({});
  const hasTabletTask = Object.values(tasks).some((task) => typeof task === 'object' && task?.type === 'digital');
  const [completed, setCompleted] = useState({});
  const [taskSearch, setTaskSearch] = useState('');
  const [taskFilter, setTaskFilter] = useState('all');
  const [actionProgress, setActionProgress] = useState({});
  const [actionInputs, setActionInputs] = useState({});
  const [actionErrors, setActionErrors] = useState({});
  const [submittedBooks, setSubmittedBooks] = useState({});
  const [scannerTaskId, setScannerTaskId] = useState('');
  const scannerVideoRef = useRef(null);
  const scannerStreamRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [role, setRole] = useState('');
  const [fellowImpostors, setFellowImpostors] = useState([]);
  const [authId, setAuthId] = useState('');
  const [playerName, setPlayerName] = useState(() => {
    try {
      return localStorage.getItem('playerName') || '';
    } catch {
      return '';
    }
  });
  const [nameInput, setNameInput] = useState(playerName);
  const [playerCode, setPlayerCode] = useState(() => {
    try {
      return localStorage.getItem('playerJoinCode') || '';
    } catch {
      return '';
    }
  });
  const [playerCodeRequired, setPlayerCodeRequired] = useState(true);
  const [loginAttempt, setLoginAttempt] = useState(0);
  const [loginError, setLoginError] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushPublicKey, setPushPublicKey] = useState('');
  const [pushMessage, setPushMessage] = useState('');
  const [pushSubscriptionSaved, setPushSubscriptionSaved] = useState(false);
  const [stationPairing, setStationPairing] = useState(null);
  const [stationPairingError, setStationPairingError] = useState('');
  const [stationPairingRemaining, setStationPairingRemaining] = useState(0);
  const audioInstanceRef = useRef(null);
  const sabotageAudioRef = useRef(null);
  if (typeof window !== 'undefined' && 'Audio' in window) {
    if (!audioInstanceRef.current) {
      audioInstanceRef.current = new Audio();
      audioInstanceRef.current.preload = 'auto';
      audioInstanceRef.current.playsInline = true;
      audioInstanceRef.current.setAttribute('playsinline', '');
    }
    if (!sabotageAudioRef.current) {
      sabotageAudioRef.current = new Audio('/sounds/sabotage.mp3');
      sabotageAudioRef.current.loop = true;
      sabotageAudioRef.current.preload = 'auto';
    }
  }
  const socketRef = useRef(null);
  const submittingActionsRef = useRef(new Set());
  const authIdRef = useRef(authId);
  authIdRef.current = authId;
  const roleRef = useRef(role);
  roleRef.current = role;
  const pushReadyRef = useRef(false);
  pushReadyRef.current = pushEnabled && pushSubscriptionSaved;
  const playerActionsRef = useRef({});
  const [meeting, setMeeting] = useState(false);
  const [gameActive, setGameActive] = useState(false);
  const [gameWinner, setGameWinner] = useState(null);
  const [isDead, setIsDead] = useState(false);
  const [ghostMode, setGhostMode] = useState(false);
  const [deadPlayersCanCompleteTasks, setDeadPlayersCanCompleteTasks] = useState(false);
  const [isImpostor, setIsImpostor] = useState(false);
  const [totalSabotageUses, setTotalSabotageUses] = useState(0);
  const [killCooldownRemainingMs, setKillCooldownRemainingMs] = useState(0);
  const killCooldownEndMsRef = useRef(0);
  const [mapOpen, setMapOpen] = useState(false);
  const [mapUrl, setMapUrl] = useState('');
  const [audioReady, setAudioReady] = useState(false);
  const [sabotageEndMs, setSabotageEndMs] = useState(0);
  const [sabotageRemainingMs, setSabotageRemainingMs] = useState(0);
  const isSabotageActive = sabotageRemainingMs > 0;
  const [sabotageDefusedCount, setSabotageDefusedCount] = useState(0);
  const [sabotageChargesRemaining, setSabotageChargesRemaining] = useState(0);
  const [sabotageMode, setSabotageMode] = useState('button');
  const [sabotageCodeInput, setSabotageCodeInput] = useState('');
  // Stopwatch state
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const [stopwatchMs, setStopwatchMs] = useState(0);
  const swLastTickRef = useRef(0);
  const playerCodeRef = useRef(playerCode);
  playerCodeRef.current = playerCode;

  // Voting state
  const [playersList, setPlayersList] = useState([]);
  const [meetingCaller, setMeetingCaller] = useState(null);
  const [meetingPhase, setMeetingPhase] = useState('idle');
  const [meetingPhaseEndMs, setMeetingPhaseEndMs] = useState(0);
  const [voteCount, setVoteCount] = useState(0);
  const [hasVoted, setHasVoted] = useState(false);
  const [selectedVoteTarget, setSelectedVoteTarget] = useState(null);
  const [votingResults, setVotingResults] = useState(null);

  // Wake Lock: keep screen awake during active game round
  useEffect(() => {
    if (!gameActive || !('wakeLock' in navigator)) return undefined;
    let wakeLockSentinel = null;
    const requestWakeLock = async () => {
      try {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
      } catch (err) {
        console.debug('Wake lock request error:', err);
      }
    };
    requestWakeLock();
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      wakeLockSentinel?.release().catch(() => {});
    };
  }, [gameActive]);

  useEffect(() => {
    fetch('/api/player-auth-config')
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((config) => setPlayerCodeRequired(config.required !== false))
      .catch((error) => {
        console.warn('Could not load player access configuration; keeping access code required.', error);
        setPlayerCodeRequired(true);
      });
  }, []);

  useEffect(() => {
    if (!playerName) return;
    const socket = io({
      query: { role: 'PLAYER' },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      timeout: 20000
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(false);
      socket.timeout(10000).emit('player-login', {
        name: playerName,
        code: playerCodeRef.current
      }, (timeoutError, response) => {
        if (timeoutError || !response?.ok) {
          const messages = {
            'invalid-name': 'Enter a name between 1 and 32 characters.',
            'invalid-player-code': 'The player access code is incorrect.',
            'player-code-not-configured': 'The server has not configured a player access code.',
            'rate-limited': `Too many login attempts. Please wait ${response?.retryAfterSec ?? 120} seconds before trying again.`,
            'persistence-unavailable': 'The server could not save your player profile. Please try again later.'
          };
          if (response?.reason === 'invalid-player-code') {
            try {
              localStorage.removeItem('playerJoinCode');
            } catch (error) {
              console.warn('Could not clear the invalid player access code.', error);
            }
            setPlayerCode('');
          }
          setLoginError(messages[response?.reason] || 'Could not connect to the game. Please try again.');
          socket.disconnect();
          return;
        }
        setLoginError('');
        setAuthId(response.id);
        setIsConnected(true);
        try {
          localStorage.setItem('playerName', response.name);
          if (playerCodeRef.current) {
            localStorage.setItem('playerJoinCode', playerCodeRef.current);
          }
        } catch {
          console.warn('Could not save the player credentials in browser storage.');
        }
        socket.timeout(5000).emit('get-push-config', (configError, config) => {
          if (configError) {
            setPushMessage('Could not check notification support. Reconnect and try again.');
            return;
          }
          if (!config?.enabled) {
            setPushMessage('Notifications are not configured on the server.');
            return;
          }
          if (!window.isSecureContext || !('Notification' in window) || !('serviceWorker' in navigator)) {
            setPushMessage('Push notifications require HTTPS and a supported browser.');
            return;
          }
          setPushEnabled(true);
          setPushPublicKey(config.publicKey);
          if (Notification.permission === 'granted') {
            syncPushSubscription(socket, config.publicKey);
          } else if (Notification.permission === 'denied') {
            setPushMessage('Notifications are blocked in your browser settings.');
          }
        });
      });
    });
    socket.on('disconnect', () => setIsConnected(false));
    socket.on('connect_error', () => setIsConnected(false));
    socket.on('player-removed', () => {
      try {
        localStorage.removeItem('playerName');
        localStorage.removeItem('playerJoinCode');
        localStorage.removeItem(`imp_completed_${authIdRef.current}`);
      } catch (error) {
        console.warn('Could not clear saved player data after roster removal.', error);
      }
      setPlayerName('');
      setNameInput('');
      setAuthId('');
      setTasks({});
      setCompleted({});
      setRole('');
      setFellowImpostors([]);
      setIsImpostor(false);
      setLoginError('Your saved player profile was removed by the admin. Enter your name to join again.');
      socket.disconnect();
    });

    socket.on('tasks', (t) => { setTasks(t || {}); });
    socket.on('progress', (p) => { setProgress(p || 0); });
    socket.on('tasks-completed', (m) => { setCompleted(m || {}); });
    socket.on('task-action-progress', ({ taskId, completed: count, submitted, required }) => {
      if (!taskId) return;
      setActionProgress((previous) => ({
        ...previous,
        [taskId]: { completed: count || 0, submitted: submitted || count || 0, required: required || 1 }
      }));
    });
    socket.on('book-submitted', ({ taskId, isbn, title, authors, approved }) => {
      if (!taskId || !isbn) return;
      setSubmittedBooks((previous) => {
        const current = previous[taskId] || [];
        const existing = current.find((book) => book.isbn === isbn);
        if (existing) {
          let merged = false;
          const books = current.filter((book) => {
            if (book.isbn !== isbn) return true;
            if (merged) return false;
            merged = true;
            return true;
          }).map((book) => book.isbn === isbn
            ? {
              ...book,
              title: title || book.title,
              authors: authors || book.authors,
              approved: approved === true
            }
            : book);
          return { ...previous, [taskId]: books };
        }
        return {
          ...previous,
          [taskId]: [...current, { isbn, title: title || '', authors: authors || '', approved: approved === true }]
        };
      });
    });
    socket.on('book-approved', ({ taskId, isbn }) => {
      setSubmittedBooks((previous) => ({
        ...previous,
        [taskId]: (previous[taskId] || []).map((book) => book.isbn === isbn ? { ...book, approved: true } : book)
      }));
    });
    socket.on('book-metadata', ({ taskId, isbn, title, authors }) => {
      if (!taskId || !isbn) return;
      setSubmittedBooks((previous) => ({
        ...previous,
        [taskId]: (previous[taskId] || []).map((book) => book.isbn === isbn
          ? { ...book, title: title || '', authors: authors || '' }
          : book)
      }));
    });
    socket.on('role', (payload) => {
      const nextRole = typeof payload === 'string' ? payload : payload?.role || '';
      const fellowPlayers = typeof payload === 'object' && Array.isArray(payload?.fellowImpostors)
        ? payload.fellowImpostors
        : [];
      setRole(nextRole);
      setStationPairing(null);
      setFellowImpostors(nextRole === 'Impostor' ? fellowPlayers : []);
      setIsImpostor(nextRole === 'Impostor');
      if (nextRole !== 'Impostor') {
        killCooldownEndMsRef.current = 0;
        setKillCooldownRemainingMs(0);
      }
    });
    socket.on('play-meeting', async () => {
      await playerActionsRef.current.playSound('/sounds/meeting.mp3');
      await waitMs(2000);
      await playerActionsRef.current.playSound('/sounds/sussy-boy.mp3');
    });
    socket.on('meeting-started', (payload) => {
      setMeeting(true);
      setMeetingCaller(payload?.caller || null);
      setMeetingPhase('discussion');
      setMeetingPhaseEndMs(0);
      setVoteCount(0);
      setHasVoted(false);
      setSelectedVoteTarget(null);
      setVotingResults(null);
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    });
    socket.on('meeting-ended', () => {
      setMeeting(false);
      setMeetingCaller(null);
      setMeetingPhase('idle');
      setMeetingPhaseEndMs(0);
      setVoteCount(0);
      setHasVoted(false);
      setSelectedVoteTarget(null);
      setVotingResults(null);
    });
    socket.on('meeting-state', (payload) => {
      setMeeting(!!payload?.isMeeting);
      if (payload?.caller) setMeetingCaller(payload.caller);
      if (payload?.phase) setMeetingPhase(payload.phase);
      if (typeof payload?.phaseEndMs === 'number') setMeetingPhaseEndMs(payload.phaseEndMs);
      if (typeof payload?.voteCount === 'number') setVoteCount(payload.voteCount);
      if (typeof payload?.hasVoted === 'boolean') setHasVoted(payload.hasVoted);
      if (payload?.results) setVotingResults(payload.results);
    });
    socket.on('vote-cast', ({ totalVotes }) => {
      if (typeof totalVotes === 'number') setVoteCount(totalVotes);
    });
    socket.on('meeting-phase', ({ phase, phaseEndMs }) => {
      if (phase) setMeetingPhase(phase);
      if (typeof phaseEndMs === 'number') setMeetingPhaseEndMs(phaseEndMs);
    });
    socket.on('voting-results', (results) => {
      setVotingResults(results || null);
      if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
    });
    socket.on('play-vote-result', async () => {
      await playerActionsRef.current.playSound('/sounds/vote-result.mp3');
    });
    socket.on('players-updated', (list) => {
      if (Array.isArray(list)) setPlayersList(list);
    });
    socket.on('game-started', async () => {
      playerActionsRef.current.stopAllSounds();
      await playerActionsRef.current.playSound('/sounds/start.mp3');
      setTotalSabotageUses(0);
      setSabotageEndMs(0);
      setSabotageRemainingMs(0);
      setSabotageDefusedCount(0);
      setGameWinner(null);
      setStationPairing(null);
      setIsDead(false);
      setGhostMode(false);
      setGameActive(true);
      setMeeting(false);
      setMeetingCaller(null);
      setMeetingPhase('idle');
      setMeetingPhaseEndMs(0);
      setVoteCount(0);
      setHasVoted(false);
      setSelectedVoteTarget(null);
      setVotingResults(null);
    });
    socket.on('game-ended', () => {
      playerActionsRef.current.stopAllSounds();
      killCooldownEndMsRef.current = 0;
      setKillCooldownRemainingMs(0);
      setTotalSabotageUses(0);
      setSabotageEndMs(0);
      setSabotageRemainingMs(0);
      setSabotageDefusedCount(0);
      setSabotageChargesRemaining(0);
      setStationPairing(null);
      setGameActive(false);
      setIsDead(false);
      setGhostMode(false);
      setMeeting(false);
      setMeetingCaller(null);
      setMeetingPhase('idle');
      setMeetingPhaseEndMs(0);
      setVoteCount(0);
      setHasVoted(false);
      setSelectedVoteTarget(null);
      setVotingResults(null);
    });
    socket.on('state', (s) => {
      setMeeting(!!s?.isMeeting);
      setMeetingPhase(s?.meetingPhase || (s?.isMeeting ? 'discussion' : 'idle'));
      setMeetingPhaseEndMs(typeof s?.meetingPhaseEndMs === 'number' ? s.meetingPhaseEndMs : 0);
      setGameActive(!!s?.isGameActive);
      setGameWinner(['crewmates', 'impostors'].includes(s?.gameWinner) ? s.gameWinner : null);
      setDeadPlayersCanCompleteTasks(s?.deadPlayersCanCompleteTasks === true);
      setMapUrl(typeof s?.mapUrl === 'string' ? s.mapUrl : '');
      if (typeof s?.sabotageChargesRemaining === 'number') setSabotageChargesRemaining(s.sabotageChargesRemaining);
      if (typeof s?.sabotageDefusedCount === 'number') setSabotageDefusedCount(s.sabotageDefusedCount);
      if (s?.sabotageMode === 'button' || s?.sabotageMode === 'qr') setSabotageMode(s.sabotageMode);
      if (Array.isArray(s?.players)) setPlayersList(s.players);
      if (s?.meetingCaller) setMeetingCaller(s.meetingCaller);
      if (typeof s?.voteCount === 'number') setVoteCount(s.voteCount);
      if (s?.meetingResults) setVotingResults(s.meetingResults);
    });
    socket.on('player-dead', () => {
      setIsDead(true);
      if (navigator.vibrate) navigator.vibrate([400, 200, 400]);
    });
    socket.on('ghost-mode', () => setGhostMode(true));
    socket.on('sabotage-started', ({ endMs }) => {
      setSabotageEndMs(endMs || 0);
      setSabotageRemainingMs(Math.max(0, (endMs || 0) - Date.now()));
      playerActionsRef.current.playLoop('/sounds/sabotage.mp3', endMs);
      if (navigator.vibrate) navigator.vibrate([300, 200, 300, 200, 300]);
      if ('Notification' in window && Notification.permission === 'granted' &&
          !pushReadyRef.current && document.visibilityState === 'visible') {
        new Notification('Sabotage activated', {
          body: 'Two players must press Defuse sabotage before the timer expires.',
          tag: 'among-us-sabotage',
          icon: '/images/emergency-meeting.jpg'
        });
      }
    });
    socket.on('sabotage-ended', ({ reason } = {}) => {
      setSabotageEndMs(0);
      setSabotageRemainingMs(0);
      setSabotageDefusedCount(0);
      playerActionsRef.current.stopLoop();
      if (reason === 'defused' &&
          'Notification' in window && Notification.permission === 'granted' &&
          !pushReadyRef.current && document.visibilityState === 'visible') {
        new Notification('Sabotage defused', {
          body: 'The sabotage was successfully defused by two players.',
          tag: 'among-us-sabotage-defused',
          icon: '/images/emergency-meeting.jpg'
        });
      }
    });
    socket.on('sabotage-progress', ({ completed }) => {
      if (typeof completed === 'number') setSabotageDefusedCount(completed);
    });
    socket.on('sabotage-charges', ({ remaining }) => {
      setSabotageChargesRemaining(remaining || 0);
    });
    socket.on('sabotage-usage', ({ uses }) => {
      setTotalSabotageUses(Number.isInteger(uses) && uses >= 0 ? uses : 0);
    });
    socket.on('kill-cooldown-updated', ({ endMs }) => {
      const nextEndMs = Number.isFinite(endMs) ? endMs : 0;
      killCooldownEndMsRef.current = nextEndMs;
      const remaining = nextEndMs - Date.now();
      setKillCooldownRemainingMs(Math.max(0, remaining));
    });
    socket.on('game-won', async (result) => {
      if (!['crewmates', 'impostors'].includes(result?.winner)) return;
      setGameWinner(result.winner);
      const isPlayerImpostor = roleRef.current === 'Impostor';
      const playerWon = (isPlayerImpostor && result.winner === 'impostors') ||
        (!isPlayerImpostor && result.winner === 'crewmates');
      await playerActionsRef.current.playSound(playerWon ? '/sounds/you-win.mp3' : '/sounds/you-lose.mp3');
      if ('Notification' in window && Notification.permission === 'granted' &&
          !pushReadyRef.current &&
          document.visibilityState === 'visible') {
        const winnerName = result.winner === 'crewmates' ? 'Crewmates' : 'Impostors';
        new Notification(`${winnerName} win!`, {
          body: result.body || 'The game has finished.',
          tag: 'among-us-game-won',
          icon: '/images/emergency-meeting.jpg'
        });
      }
    });

    const reconnectWhenVisible = () => {
      if (document.visibilityState === 'visible' && !socket.connected) {
        socket.connect();
      }
    };
    document.addEventListener('visibilitychange', reconnectWhenVisible);

    return () => {
      document.removeEventListener('visibilitychange', reconnectWhenVisible);
      socket.disconnect();
    };
  }, [playerName, loginAttempt]);

  useEffect(() => {
    if (!sabotageEndMs) {
      setSabotageRemainingMs(0);
      return undefined;
    }
    const updateRemaining = () => setSabotageRemainingMs(Math.max(0, sabotageEndMs - Date.now()));
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 250);
    return () => window.clearInterval(timer);
  }, [sabotageEndMs]);

  async function syncPushSubscription(socket, publicKey, requestPermission = false) {
    try {
      if (!window.isSecureContext || !('Notification' in window) || !('serviceWorker' in navigator)) {
        throw new Error('Push notifications require HTTPS and a supported browser.');
      }
      let permission = Notification.permission;
      if (permission === 'default' && requestPermission) {
        permission = await Notification.requestPermission();
      }
      if (permission !== 'granted') {
        throw new Error(permission === 'denied'
          ? 'Notifications are blocked in your browser settings.'
          : 'Allow notifications to receive meeting alerts.');
      }
      const registration = await navigator.serviceWorker.register('/sw.js');
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidKey(publicKey)
        });
      }
      const response = await new Promise((resolve, reject) => {
        socket.timeout(10000).emit('save-push-subscription', { subscription: subscription.toJSON() }, (error, result) => {
          if (error) reject(new Error('The server did not save your notification settings.'));
          else if (!result?.ok) reject(new Error(result?.reason === 'persistence-unavailable'
            ? 'The server could not save your notification settings.'
            : 'The server could not enable notifications.'));
          else resolve(result);
        });
      });
      setPushSubscriptionSaved(true);
      setPushMessage(response.ok ? 'Meeting notifications are enabled on this device.' : '');
    } catch (error) {
      console.error('Could not enable push notifications:', error);
      setPushSubscriptionSaved(false);
      setPushMessage(error.message || 'Could not enable notifications.');
    }
  }

  function loginWithName(event) {
    event.preventDefault();
    void enableAudio();
    const name = nameInput.trim();
    if (!name) {
      setLoginError('Enter your name to join.');
      return;
    }
    setLoginError('');
    try {
      localStorage.setItem('playerJoinCode', playerCode);
    } catch {
      console.warn('Could not save the player access code in browser storage.');
    }
    setPlayerName(name);
    setLoginAttempt((attempt) => attempt + 1);
  }

  function createStationPairingCode() {
    if (!hasTabletTask) return;
    const socket = socketRef.current;
    if (!socket?.connected) {
      setStationPairingError('Connect to the game server before generating a tablet code.');
      return;
    }
    socket.timeout(5000).emit('station-pairing-code', (timeoutError, response) => {
      if (timeoutError || !response?.ok) {
        setStationPairing(null);
        setStationPairingError(timeoutError
          ? 'The server did not respond. Try again.'
          : 'Tablet codes are only available to crewmates during an active game.');
        return;
      }
      setStationPairing({ code: response.code, expiresAt: response.expiresAt });
      setStationPairingError('');
    });
  }

  useEffect(() => {
    if (!stationPairing?.expiresAt) {
      setStationPairingRemaining(0);
      return undefined;
    }
    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((stationPairing.expiresAt - Date.now()) / 1000));
      setStationPairingRemaining(remaining);
      if (remaining === 0) setStationPairing(null);
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [stationPairing]);

  useEffect(() => {
    if (!hasTabletTask) {
      setStationPairing(null);
      setStationPairingError('');
    }
  }, [hasTabletTask]);

  function toggleTask(taskId, checked) {
    const socket = socketRef.current;
    if (!socket) return;
    if (isImpostor) {
      socket.emit('impostor-task-complete', taskId, !!checked);
      setCompleted((prev) => {
        const next = { ...prev, [taskId]: !!checked };
        try {
          const key = `imp_completed_${authId || 'unknown'}`;
          const current = JSON.parse(localStorage.getItem(key) || '{}');
          current[taskId] = !!checked;
          localStorage.setItem(key, JSON.stringify(current));
        } catch (error) {
          console.warn('Could not persist impostor task progress.', error);
        }

        return next;
      });
      return;
    }
    socket.emit(checked ? 'task-complete' : 'task-incomplete', taskId);
  }

  function submitTaskAction(taskId) {
    const value = (actionInputs[taskId] || '').trim();
    const submissionKey = `${taskId}:${value}`;
    if (!value || disableTasks || submittingActionsRef.current.has(submissionKey)) return;
    submittingActionsRef.current.add(submissionKey);
    const socket = socketRef.current;
    if (!socket) {
      submittingActionsRef.current.delete(submissionKey);
      return;
    }
    socket.timeout(5000).emit('task-action', taskId, value, (timeoutError, response) => {
      submittingActionsRef.current.delete(submissionKey);
      if (timeoutError || !response?.ok) {
        const messages = {
          'invalid-isbn': 'That is not a valid ISBN-10 or ISBN-13.',
          'invalid-qr': 'This QR value does not belong to the task.',
          duplicate: 'This value was already submitted.',
          unavailable: 'The task is not available right now.',
          'invalid-task': 'This task is no longer assigned to you.',
          'empty-value': 'Enter or scan a value first.'
        };
        setActionErrors((previous) => ({
          ...previous,
          [taskId]: timeoutError
            ? 'The server did not respond. Check your connection and try again.'
            : messages[response?.reason] || `The value could not be submitted${response?.reason ? ` (${response.reason})` : ''}.`
        }));
        return;
      }
      setActionErrors((previous) => ({ ...previous, [taskId]: '' }));
      setActionInputs((previous) => ({ ...previous, [taskId]: '' }));
    });
  }

  function removeSubmittedIsbn(taskId, isbn) {
    socketRef.current?.timeout(5000).emit('task-action-remove', taskId, isbn, (timeoutError, response) => {
      if (timeoutError || !response?.ok) {
        setActionErrors((previous) => ({ ...previous, [taskId]: 'The ISBN could not be removed.' }));
        return;
      }

      setSubmittedBooks((previous) => ({
        ...previous,
        [taskId]: (previous[taskId] || []).filter((book) => book.isbn !== isbn)
      }));
    });
  }

  function approveSubmittedIsbn(taskId, isbn) {
    socketRef.current?.timeout(5000).emit('task-action-approve', taskId, isbn, (timeoutError, response) => {
      if (timeoutError || !response?.ok) {
        setActionErrors((previous) => ({ ...previous, [taskId]: 'The ISBN could not be approved.' }));
      }
    });
  }

  function stopQrScanner() {
    scannerStreamRef.current?.getTracks().forEach((track) => track.stop());
    scannerStreamRef.current = null;
    setScannerTaskId('');
  }

  async function startQrScanner(taskId) {
    if (!navigator.mediaDevices?.getUserMedia) {
      setPushMessage('Camera scanning is not supported on this browser/device. Enter the value manually.');
      return;
    }
    if (!window.isSecureContext) {
      setPushMessage('Camera scanning requires HTTPS. Open the game through a secure HTTPS link or enter the value manually.');
      return;
    }
    setScannerTaskId(taskId);
  }

  useEffect(() => {
    if (!scannerTaskId) return undefined;
    let cancelled = false;
    let animId = null;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const scan = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          }
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        scannerStreamRef.current = stream;
        if (scannerVideoRef.current) {
          const video = scannerVideoRef.current;
          video.srcObject = stream;
          video.muted = true;
          video.autoplay = true;
          video.playsInline = true;
          video.setAttribute('webkit-playsinline', 'true');
          await video.play();
        }

        let detector = null;
        if ('BarcodeDetector' in window) {
          try {
            detector = new window.BarcodeDetector({ formats: ['qr_code'] });
          } catch {
            detector = null;
          }
        }

        let jsQRModule = null;
        if (!detector) {
          try {
            const mod = await import('jsqr');
            jsQRModule = mod.default || mod;
          } catch (e) {
            console.warn('Failed to dynamically load jsQR fallback:', e);
          }
        }

        const tick = async () => {
          if (cancelled || !scannerVideoRef.current) return;
          const video = scannerVideoRef.current;
          if (video.readyState >= 2) {
            let detectedValue = null;

            if (detector) {
              try {
                const codes = await detector.detect(video);
                if (codes?.[0]?.rawValue) {
                  detectedValue = codes[0].rawValue;
                }
              } catch {
                // fall through to jsQR
              }
            }

            if (!detectedValue && ctx && video.videoWidth && video.videoHeight) {
              try {
                if (!jsQRModule) {
                  const mod = await import('jsqr');
                  jsQRModule = mod.default || mod;
                }
                if (jsQRModule) {
                  canvas.width = video.videoWidth;
                  canvas.height = video.videoHeight;
                  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                  const code = jsQRModule(imageData.data, imageData.width, imageData.height, {
                    inversionAttempts: 'attemptBoth'
                  });
                  if (code?.data) {
                    detectedValue = code.data;
                  }
                }
              } catch (scanErr) {
                console.debug('Frame decode failed:', scanErr);
              }
            }

            if (detectedValue) {
              if (scannerTaskId === '__sabotage__') {
                setSabotageCodeInput(detectedValue);
              } else {
                setActionInputs((previous) => ({ ...previous, [scannerTaskId]: detectedValue }));
              }
              if (navigator.vibrate) navigator.vibrate(100);
              stopQrScanner();
              return;
            }
          }
          animId = window.requestAnimationFrame(tick);
        };
        animId = window.requestAnimationFrame(tick);
      } catch (error) {
        console.warn('Could not start QR scanner.', error);
        const message = error?.name === 'NotAllowedError'
          ? 'Camera access was denied. Allow camera access for this website in iPhone Settings or Safari, then try again.'
          : error?.name === 'NotFoundError'
            ? 'No camera was found. Enter the QR value manually.'
            : 'Could not start camera. Check HTTPS and browser permissions, then try again.';
        setPushMessage(message);
        stopQrScanner();
      }
    };
    scan();
    return () => {
      cancelled = true;
      if (animId) window.cancelAnimationFrame(animId);
      scannerStreamRef.current?.getTracks().forEach((track) => track.stop());
      scannerStreamRef.current = null;
    };
  }, [scannerTaskId]);

  function castVote() {
    if (!selectedVoteTarget || hasVoted || isDead || !meeting || votingResults) return;
    socketRef.current?.emit('cast-vote', { target: selectedVoteTarget });
    setHasVoted(true);
    if (navigator.vibrate) navigator.vibrate(100);
  }

  async function waitMs(ms) {
    await new Promise((r) => setTimeout(r, ms));
  }

  async function enableAudio() {
    const el = audioInstanceRef.current;
    if (!el) return;
    try {
      el.src = '/sounds/start.mp3';
      el.load();
      await el.play();
      el.pause();
      el.currentTime = 0;
      setAudioReady(true);
    } catch (error) {
      console.warn('Audio unlock deferred until user interaction:', error);
    }
  }

  async function playSound(url) {
    const el = audioInstanceRef.current;
    if (!el) return;
    try {
      el.pause();
      el.currentTime = 0;
      el.src = url;
      el.volume = 1.0;
      el.load();
      await el.play();
    } catch (error) {
      console.warn('Audio playback blocked by browser:', error);
    }
  }

  function playLoop() {
    const el = sabotageAudioRef.current;
    if (!el) return;
    try {
      el.currentTime = 0;
      el.volume = 1.0;
      void el.play().catch((err) => console.warn('Sabotage alarm playback blocked:', err));
    } catch (error) {
      console.warn('Sabotage alarm playback failed:', error);
    }
  }

  function stopLoop() {
    const el = sabotageAudioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
  }

  function stopAllSounds() {
    stopLoop();
    const el = audioInstanceRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
  }

  // Players report by clicking the report image, not via keyboard

  const disableTasks = meeting || !gameActive || (isDead && (!deadPlayersCanCompleteTasks || !ghostMode));
  useEffect(() => {
    const updateKillCooldown = () => {
      const remaining = Math.max(0, killCooldownEndMsRef.current - Date.now());
      setKillCooldownRemainingMs(remaining);
    };
    updateKillCooldown();
    const interval = window.setInterval(updateKillCooldown, 250);
    return () => window.clearInterval(interval);
  }, []);

  // Unlock audio on any mobile/desktop user interaction until unlocked
  useEffect(() => {
    if (audioReady) return undefined;
    const unlock = () => {
      void enableAudio();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchend', unlock, { passive: true });
    window.addEventListener('click', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchend', unlock);
      window.removeEventListener('click', unlock);
    };
  }, [audioReady]);

  // Hydrate impostor local completion and merge on top of server map
  useEffect(() => {
    if (!authId || !isImpostor) return;
    try {
      const key = `imp_completed_${authId}`;
      const stored = JSON.parse(localStorage.getItem(key) || '{}');
      setCompleted((previous) => {
        const merged = { ...previous };
        for (const tid of Object.keys(tasks || {})) {
          if (typeof stored[tid] === 'boolean') merged[tid] = stored[tid];
        }
        return merged;
      });
    } catch (error) {
      console.warn('Could not restore impostor task progress.', error);
    }
  }, [authId, isImpostor, tasks]);

  // Stopwatch ticker
  useEffect(() => {
    if (!stopwatchRunning) return;
    swLastTickRef.current = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const delta = now - swLastTickRef.current;
      swLastTickRef.current = now;
      setStopwatchMs((prev) => prev + delta);
    }, 250);
    return () => clearInterval(id);
  }, [stopwatchRunning]);

  function toggleStopwatch() {
    setStopwatchRunning((r) => !r);
  }
  function resetStopwatch() {
    setStopwatchMs(0);
    setStopwatchRunning(false);
  }
  function formatTime(ms) {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  playerActionsRef.current = { playLoop, playSound, stopAllSounds, stopLoop };

  const hasTasks = Object.keys(tasks).length > 0;
  const filteredTasks = Object.entries(tasks).filter(([taskId, task]) => {
    const item = typeof task === 'string' ? { label: task, room: '' } : task;
    const searchText = `${item.label || ''} ${item.room || ''}`.toLowerCase();
    if (taskSearch.trim() && !searchText.includes(taskSearch.trim().toLowerCase())) return false;
    if (taskFilter === 'open') return !completed[taskId];
    if (taskFilter === 'done') return !!completed[taskId];
    return true;
  });
  function switchPlayer() {
    try {
      localStorage.removeItem('playerName');
    } catch (error) {
      console.warn('Could not clear the saved player name.', error);
    }
    socketRef.current?.disconnect();
    setPlayerName('');
    setNameInput('');
    setAuthId('');
    setTasks({});
    setCompleted({});
    setTaskSearch('');
    setTaskFilter('all');
    setRole('');
    setFellowImpostors([]);
    setIsImpostor(false);
    setGameActive(false);
  }

  const playerIdentity = (
    <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" useFlexGap sx={{ width: '100%', maxWidth: 420, px: 0.5, gap: 0.5 }}>
      <Typography variant="subtitle2" color="text.secondary" sx={{ lineHeight: 1.2 }}>
        {playerName}
      </Typography>
      <Tooltip title={audioReady ? 'Game sound is active' : 'Click to enable game audio'}>
        <Button
          type="button"
          size="small"
          startIcon={audioReady ? <VolumeUpIcon /> : <VolumeOffIcon />}
          variant={audioReady ? 'outlined' : 'contained'}
          color={audioReady ? 'default' : 'warning'}
          onClick={() => void enableAudio()}
          sx={{ minHeight: 32, fontSize: '0.75rem', textTransform: 'none' }}
        >
          {audioReady ? 'Sound On' : 'Enable Sound'}
        </Button>
      </Tooltip>
      <Button component={RouterLink} to="/how-to-play" size="small" sx={{ minHeight: 32, fontSize: '0.75rem', textTransform: 'none' }}>
        How to play / Spielregeln
      </Button>
      <Button size="small" color="inherit" onClick={switchPlayer} sx={{ minHeight: 32, fontSize: '0.75rem', textTransform: 'none' }}>
        Switch player
      </Button>
    </Stack>
  );

  if (!playerName || loginError) {
    return (
      <Stack component="form" spacing={1.5} alignItems="center" onSubmit={loginWithName} sx={{ width: '100%', py: 1 }}>
        <Card sx={{ width: '100%', maxWidth: 420 }}>
          <CardContent>
            <Stack spacing={2} alignItems="center">
              <Box
                component="img"
                src="/app-icon.svg"
                alt="Among Us Logo"
                sx={{
                  width: 84,
                  height: 84,
                  borderRadius: 3,
                  boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
                  mt: 0.5
                }}
              />
              <Typography variant="h5" align="center" sx={{ fontWeight: 700 }}>Join the Game</Typography>
              <Typography variant="body2" color="text.secondary" align="center">
                Enter your name so the gamemaster can see when you are connected.
              </Typography>
              {loginError && <Alert severity="error" sx={{ width: '100%' }}>{loginError}</Alert>}
              <TextField
                autoFocus
                label="Your name"
                value={nameInput}
                onChange={(event) => setNameInput(event.target.value)}
                inputProps={{ maxLength: 32 }}
                required
                fullWidth
              />
              {playerCodeRequired && (
                <TextField
                  label="Player access code"
                  type="password"
                  value={playerCode}
                  onChange={(event) => setPlayerCode(event.target.value)}
                  required
                  fullWidth
                />
              )}
              <Button type="submit" variant="contained">Connect</Button>
              <Button component={RouterLink} to="/how-to-play" color="inherit">
                How to play / Spielregeln
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </Stack>
    );
  }

  if (!gameActive) {
    return (
      <Stack spacing={1} alignItems="center" sx={{ width: '100%' }}>
        <OfflineBanner isConnected={isConnected} />
        {playerIdentity}
        {isConnected && pushMessage && <Alert severity={pushEnabled && Notification.permission === 'granted' ? 'success' : 'info'}>{pushMessage}</Alert>}
        {isConnected && pushEnabled && !pushSubscriptionSaved && (
          <Button variant="outlined" onClick={() => syncPushSubscription(socketRef.current, pushPublicKey, true)}>
            Enable game notifications
          </Button>
        )}
        <Card sx={{ width: '100%', maxWidth: 420 }}>
          <CardContent>
            <Typography variant="h5" align="center">{gameWinner ? 'GAME OVER' : 'GAME NOT STARTED'}</Typography>
            {gameWinner && (
              <Typography align="center">
                {gameWinner === 'crewmates' ? 'Crewmates' : 'Impostors'} win!
              </Typography>
            )}
          </CardContent>
        </Card>
        <Tooltip title="Open Map">
          <IconButton color="primary" onClick={() => setMapOpen(true)}>
            <MapIcon />
          </IconButton>
        </Tooltip>
        <Dialog open={mapOpen} onClose={() => setMapOpen(false)} maxWidth="lg">
          <DialogContent sx={{ p: 0 }}>
            <Box component="img" src={mapUrl || '/images/MAP.JPG'} alt="Map" sx={{ maxWidth: '90vw', maxHeight: '80vh', display: 'block' }} />
          </DialogContent>
        </Dialog>
        <WinnerSnackbar winner={gameWinner} onClose={() => setGameWinner(null)} />
      </Stack>
    );
  }

  if (gameActive && !hasTasks) {
    return (
      <Stack spacing={1} alignItems="center" sx={{ width: '100%' }}>
        <OfflineBanner isConnected={isConnected} />
        {playerIdentity}
        {isConnected && pushMessage && <Alert severity={pushEnabled && Notification.permission === 'granted' ? 'success' : 'info'}>{pushMessage}</Alert>}
        {isConnected && pushEnabled && !pushSubscriptionSaved && (
          <Button variant="outlined" onClick={() => syncPushSubscription(socketRef.current, pushPublicKey, true)}>
            Enable meeting notifications
          </Button>
        )}
        <Card sx={{ width: '100%', maxWidth: 420 }}>
          <CardContent>
            <Typography variant="h5" align="center">Getting your round ready</Typography>
            <Typography align="center">You joined while the round is active. Your crewmate tasks are being assigned.</Typography>
          </CardContent>
        </Card>
        <MeetingOverlay
          open={meeting}
          caller={meetingCaller}
          players={playersList}
          authId={authId}
          isDead={isDead}
          meetingPhase={meetingPhase}
          meetingPhaseEndMs={meetingPhaseEndMs}
          voteCount={voteCount}
          hasVoted={hasVoted}
          selectedTarget={selectedVoteTarget}
          onSelectTarget={setSelectedVoteTarget}
          onConfirmVote={castVote}
          results={votingResults}
        />
        <WinnerSnackbar winner={gameWinner} onClose={() => setGameWinner(null)} />
      </Stack>
    );
  }

  return (
    <Stack spacing={1} alignItems="center" sx={{ width: '100%' }}>
      <OfflineBanner isConnected={isConnected} />
      {playerIdentity}
      {isConnected && pushMessage && <Alert severity={pushEnabled && Notification.permission === 'granted' ? 'success' : 'info'}>{pushMessage}</Alert>}
      {isConnected && pushEnabled && !pushSubscriptionSaved && (
        <Button variant="outlined" onClick={() => syncPushSubscription(socketRef.current, pushPublicKey, true)}>
          Enable meeting notifications
        </Button>
      )}
      {/* Stopwatch */}
      <Stack spacing={1} direction="row" alignItems="center">
        <Typography variant="h6" sx={{ minWidth: 72, textAlign: 'center' }}>{formatTime(stopwatchMs)}</Typography>
        <Button size="small" variant="outlined" onClick={toggleStopwatch}>{stopwatchRunning ? 'Pause' : 'Start'}</Button>
        <Button size="small" variant="text" onClick={resetStopwatch} disabled={stopwatchMs === 0}>Reset</Button>
      </Stack>
      <Stack direction="row" spacing={2} alignItems="center" justifyContent="center">
        <Box component="img" src="/images/report.png" alt="Report" sx={{ width: 140, cursor: isDead ? 'not-allowed' : 'pointer', opacity: isDead ? 0.5 : 1, borderRadius: 1 }} onClick={() => { if (!isDead) socketRef.current?.emit('report'); }} />
        {isImpostor && (
          <Box sx={{ position: 'relative', width: 140 }}>
            <Box component="img" src={killCooldownRemainingMs > 0 ? '/images/kill-cooldown.png' : '/images/kill.png'} alt="Kill" sx={{ width: '100%', cursor: killCooldownRemainingMs > 0 ? 'not-allowed' : 'pointer', borderRadius: 1 }} onClick={() => { if (killCooldownRemainingMs <= 0) socketRef.current?.emit('kill'); }} />
            {killCooldownRemainingMs > 0 && (
              <Box sx={{ position: 'absolute', bottom: 6, right: 6, bgcolor: 'rgba(0,0,0,0.85)', color: '#fff', px: 1, py: 0.25, borderRadius: '12px', fontSize: 14, fontWeight: 700 }}>
                {Math.ceil(killCooldownRemainingMs / 1000)}s
              </Box>
            )}

          </Box>
        )}
        <Tooltip title="Open Map">
          <IconButton color="primary" onClick={() => setMapOpen(true)}>
            <MapIcon />
          </IconButton>
        </Tooltip>
      </Stack>

      {isSabotageActive && (
        <Alert
          severity="error"
          variant="filled"
          sx={{
            width: '100%',
            maxWidth: 420,
            boxSizing: 'border-box',
            '& .MuiAlert-message': { width: '100%', minWidth: 0 }
          }}
        >
          <Stack spacing={{ xs: 0.75, sm: 1 }} alignItems="center" sx={{ textAlign: 'center' }}>
            <Typography
              fontWeight={700}
              sx={{ fontSize: { xs: '0.95rem', sm: '1rem' }, overflowWrap: 'anywhere' }}
            >
              SABOTAGE! Defuse it before time runs out.
            </Typography>
            <Typography sx={{ fontSize: { xs: '2rem', sm: '2.5rem' }, lineHeight: 1 }} fontWeight={800}>
              {Math.ceil(sabotageRemainingMs / 1000)}s
            </Typography>
            <Typography variant="body2">
              Players who have defused: {sabotageDefusedCount} / 2
            </Typography>
            {!isDead && sabotageMode === 'button' && (
              <Button
                variant="contained"
                color="warning"
                fullWidth
                sx={{ maxWidth: 260, whiteSpace: 'normal' }}
                disabled={sabotageDefusedCount >= 2}
                onClick={() => socketRef.current?.emit('defuse-sabotage')}
              >
                Defuse sabotage
              </Button>
            )}
            {!isDead && sabotageMode === 'qr' && (
              <Stack spacing={1} sx={{ width: '100%', maxWidth: 300 }}>
                <TextField
                  size="small"
                  label="QR value (scan or enter)"
                  value={sabotageCodeInput}
                  onChange={(event) => setSabotageCodeInput(event.target.value)}
                />
                <Stack direction="row" spacing={1}>
                  <Button
                    variant="outlined"
                    color="inherit"
                    onClick={() => startQrScanner('__sabotage__')}
                  >
                    Scan QR
                  </Button>
                  <Button
                    variant="contained"
                    color="warning"
                    disabled={!sabotageCodeInput.trim()}
                    onClick={() => {
                      socketRef.current?.emit('defuse-sabotage', sabotageCodeInput.trim());
                      setSabotageCodeInput('');
                    }}
                  >
                    Submit
                  </Button>
                </Stack>
              </Stack>
            )}
          </Stack>
        </Alert>
      )}

      {isImpostor && (
        <Stack spacing={1} alignItems="center">
          <Button variant="contained" color="error" disabled={!gameActive || meeting || isSabotageActive || sabotageChargesRemaining <= 0} onClick={() => socketRef.current?.emit('sabotage')}>
            Sabotage
          </Button>
          <Typography variant="caption" color={sabotageChargesRemaining > 0 ? 'text.secondary' : 'error'}>
            Total sabotages used: {totalSabotageUses} · Shared charges remaining: {sabotageChargesRemaining}
          </Typography>
        </Stack>
      )}

      {role ? (
        <Alert severity={role === 'Impostor' ? 'error' : 'info'}>
          <Stack spacing={0.5}>
            <Typography>
              You are {role === 'Impostor' ? 'an' : 'a'} {role}.
            </Typography>
            {role === 'Impostor' && fellowImpostors.length > 0 && (
              <Typography variant="body2">
                Fellow impostors: {fellowImpostors.join(', ')}
              </Typography>
            )}
          </Stack>
        </Alert>
      ) : null}
      {isDead && (
        <Alert severity="warning">
          {deadPlayersCanCompleteTasks
            ? 'You are eliminated, but you can still complete tasks.'
            : 'You are eliminated and can no longer complete tasks.'}
        </Alert>
      )}
      {gameActive && role === 'Crewmate' && !isDead && (
        <Button
          variant="outlined"
          color="error"
          onClick={() => {
            if (window.confirm('Confirm that you have been eliminated?')) {
              socketRef.current?.emit('mark-dead');
            }
          }}
        >
          Mark me as eliminated
        </Button>
      )}

      <Card sx={{ width: '100%', maxWidth: 420, textAlign: 'left' }}>
        <CardContent>
          <Typography gutterBottom>Progress</Typography>
          <Box display="flex" alignItems="center" gap={2}>
            <Box flexGrow={1}>
              <LinearProgress variant="determinate" value={progress * 100} />
            </Box>
            <Typography variant="body2">{(progress * 100).toFixed(0)}%</Typography>
          </Box>
        </CardContent>
      </Card>

      {role === 'Crewmate' && hasTabletTask && (!isDead || (deadPlayersCanCompleteTasks && ghostMode)) && (
        <Card sx={{ width: '100%', maxWidth: 420, textAlign: 'left' }}>
          <CardContent>
            <Stack spacing={1}>
              <Typography variant="h6">Tablet task station</Typography>
              <Typography variant="body2" color="text.secondary">
                Generate a one-time code on your phone, then enter it on the tablet in the task room.
              </Typography>
              <Button variant="outlined" onClick={createStationPairingCode}>
                Generate tablet code
              </Button>
              {stationPairing && stationPairingRemaining > 0 && (
                <Alert severity="info" sx={{ textAlign: 'center' }}>
                  <Typography variant="h4" fontWeight={800} letterSpacing={4}>
                    {stationPairing.code}
                  </Typography>
                  <Typography variant="caption">Expires in {stationPairingRemaining}s · use once</Typography>
                </Alert>
              )}
              {stationPairingError && <Alert severity="error">{stationPairingError}</Alert>}
            </Stack>
          </CardContent>
        </Card>
      )}

      <Card sx={{ width: '100%', maxWidth: 420, textAlign: 'left' }}>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 1 }}>
            <Typography variant="h6">Tasks</Typography>
            <Typography variant="caption" color="text.secondary">
              {Object.values(completed).filter(Boolean).length} / {Object.keys(tasks).length} done
            </Typography>
          </Stack>
          <Stack spacing={1} sx={{ mb: 1 }}>
            <TextField
              size="small"
              label="Search tasks"
              value={taskSearch}
              onChange={(event) => setTaskSearch(event.target.value)}
              fullWidth
            />
            <Stack direction="row" spacing={1}>
              {[
                ['all', 'All'],
                ['open', 'Open'],
                ['done', 'Done']
              ].map(([value, label]) => (
                <Button
                  key={value}
                  size="small"
                  variant={taskFilter === value ? 'contained' : 'outlined'}
                  onClick={() => setTaskFilter(value)}
                >
                  {label}
                </Button>
              ))}
            </Stack>
          </Stack>
          <List>
            {filteredTasks.map(([taskId, task]) => {
              const item = typeof task === 'string' ? { label: task, type: 'manual' } : task;
              const action = actionProgress[taskId] || {
                completed: 0,
                submitted: 0,
                required: item.type === 'isbn' ? item.isbnCount || 1 : item.qrCodes?.length || 1
              };
              return (
              <ListItem key={taskId} disableGutters>
                <Stack spacing={1} sx={{ width: '100%' }}>
                  {item.type === 'digital' ? (
                    <Stack spacing={0.75} sx={{ pl: 1 }}>
                      <ListItemText primary={item.room ? `${item.label} (${item.room})` : item.label} />
                      <Chip
                        size="small"
                        sx={{ alignSelf: 'flex-start' }}
                        color={completed[taskId] ? 'success' : 'primary'}
                        label={completed[taskId] ? 'Completed at tablet station' : `Complete on tablet in ${item.room}`}
                      />
                    </Stack>
                  ) : (
                    <FormControlLabel
                      control={item.type === 'manual'
                        ? <Checkbox disabled={disableTasks} checked={!!completed[taskId]} onChange={(e) => toggleTask(taskId, e.target.checked)} />
                        : <Checkbox disabled checked={!!completed[taskId]} />}
                      label={<ListItemText primary={item.room ? `${item.label} (${item.room})` : item.label} />}
                    />
                  )}
                  {['qr', 'isbn'].includes(item.type) && (
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ pl: 4 }}>
                      <TextField
                        size="small"
                        fullWidth
                        label={item.type === 'isbn' ? 'ISBN (scan or enter)' : 'QR value (scan or enter)'}
                        value={actionInputs[taskId] || ''}
                        disabled={disableTasks || !!completed[taskId]}
                        onChange={(event) => setActionInputs((previous) => ({ ...previous, [taskId]: event.target.value }))}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            submitTaskAction(taskId);
                          }
                        }}
                      />
                      <Button
                        variant="outlined"
                        onClick={() => item.type === 'qr' && !(actionInputs[taskId] || '').trim()
                          ? startQrScanner(taskId)
                          : submitTaskAction(taskId)}
                        disabled={disableTasks || !!completed[taskId]}
                      >
                        {item.type === 'isbn' ? 'Add ISBN' : (actionInputs[taskId] || '').trim() ? 'Submit QR' : 'Scan QR'}
                      </Button>
                    </Stack>
                  )}
                  {actionErrors[taskId] && <Alert severity="error" sx={{ ml: 4 }}>{actionErrors[taskId]}</Alert>}
                  {item.type === 'isbn' && submittedBooks[taskId]?.length > 0 && (
                    <Stack spacing={0.5} sx={{ ml: 4 }}>
                      <Typography variant="caption" color="text.secondary">Submitted books</Typography>
                      {submittedBooks[taskId].map((book) => (
                        <Stack key={book.isbn} direction="row" spacing={1} alignItems="center">
                          <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Typography variant="body2">{book.isbn}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              {book.title || 'Looking up title…'}{book.authors ? ` — ${book.authors}` : ''} · {book.approved ? 'Approved' : 'Needs approval'}
                            </Typography>
                          </Box>
                          {!book.approved && (
                            <Button size="small" color="success" onClick={() => approveSubmittedIsbn(taskId, book.isbn)}>
                              Approve
                            </Button>
                          )}
                          <Button size="small" color="error" onClick={() => removeSubmittedIsbn(taskId, book.isbn)}>
                            Remove
                          </Button>
                        </Stack>
                      ))}
                    </Stack>
                  )}
                  {['qr', 'isbn'].includes(item.type) && (
                    <Chip
                      size="small"
                      sx={{ alignSelf: 'flex-start', ml: 4 }}
                      label={item.type === 'isbn'
                        ? `${action.completed} approved / ${action.required} (${action.submitted} submitted)`
                        : `${action.completed} / ${action.required}`}
                      color={completed[taskId] ? 'success' : 'default'}
                    />
                  )}
                </Stack>
              </ListItem>
              );
            })}
            {filteredTasks.length === 0 && (
              <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                No tasks match this view.
              </Typography>
            )}
          </List>
        </CardContent>
      </Card>

      <Dialog open={!!scannerTaskId} onClose={stopQrScanner}>
        <DialogContent>
          <Typography gutterBottom>Point the camera at the task QR code.</Typography>
          <Box
            ref={scannerVideoRef}
            component="video"
            muted
            autoPlay
            playsInline
            sx={{ width: 'min(80vw, 420px)', minHeight: 220, display: 'block', objectFit: 'cover', backgroundColor: '#000' }}
          />
          <Button fullWidth sx={{ mt: 1 }} onClick={stopQrScanner}>Cancel</Button>
        </DialogContent>
      </Dialog>

      <MeetingOverlay
        open={meeting}
        caller={meetingCaller}
        players={playersList}
        authId={authId}
        isDead={isDead}
        meetingPhase={meetingPhase}
        meetingPhaseEndMs={meetingPhaseEndMs}
        voteCount={voteCount}
        hasVoted={hasVoted}
        selectedTarget={selectedVoteTarget}
        onSelectTarget={setSelectedVoteTarget}
        onConfirmVote={castVote}
        results={votingResults}
      />

      <Dialog open={mapOpen} onClose={() => setMapOpen(false)} maxWidth="lg">
        <DialogContent sx={{ p: 0 }}>
          <Box component="img" src={mapUrl || '/images/MAP.JPG'} alt="Map" sx={{ maxWidth: '90vw', maxHeight: '80vh', display: 'block' }} />
        </DialogContent>
      </Dialog>
      <WinnerSnackbar winner={gameWinner} onClose={() => setGameWinner(null)} />
    </Stack>
  );
}
