import { useState } from 'react'
import { Box, Button, Card, CardContent, Chip, Divider, Stack, Typography } from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import { Link as RouterLink } from 'react-router-dom'

const copy = {
  de: {
    back: 'Zurück zum Spiel',
    title: 'Among Us IRL',
    subtitle: 'Die Kurzregeln für neue Spieler',
    intro: 'Wie im Videospiel gibt es Crewmates und Impostors – nur erledigt ihr Aufgaben gemeinsam an echten Orten und nutzt euer Handy für Rollen, Aufgaben und Meetings.',
    sections: [
      {
        title: '1. Beitreten & starten',
        body: 'Melde dich mit deinem Namen und dem Spielcode auf deinem Handy an. Sobald der Gamemaster die Runde startet, siehst nur du deine Rolle und deine Aufgaben. Behalte deine Rolle geheim.'
      },
      {
        title: '2. Als Crewmate',
        body: 'Gehe zu den angegebenen Orten und erledige deine Aufgaben. Je nach Aufgabe bestätigst du sie auf dem Handy, scannst einen QR-Code oder erledigst sie am Tablet. Der gemeinsame Fortschritt steigt mit jeder erledigten Aufgabe.',
        image: '/app-icon.svg',
        imageAlt: 'Crewmate'
      },
      {
        title: '3. Als Impostor',
        body: 'Täusche Aufgaben vor und eliminiere Crewmates nach dem vereinbarten Spielsignal. Die Kill-Taste auf dem Handy verwaltet deinen Cooldown; sie eliminiert niemanden automatisch. Eine betroffene Crewmate-Person tippt danach auf „Mark me as eliminated“.',
        image: '/images/kill.png',
        imageAlt: 'Kill-Symbol für die Impostor-Rolle'
      },
      {
        title: '4. Meetings & Abstimmung',
        body: 'Finde eine Leiche oder tippe auf „Report“, um ein Meeting zu starten. Kehre zum vereinbarten Treffpunkt zurück. Nach der Diskussion stimmt ihr auf dem Handy ab, wen ihr rauswählt – oder ihr überspringt die Abstimmung. Eliminierte Spieler stimmen nicht mit.',
        image: '/images/report.png',
        imageAlt: 'Report-Symbol aus dem Spiel'
      },
      {
        title: '5. Sabotage & Sieg',
        body: 'Impostors können eine Sabotage auslösen. Befolgt die Anweisungen auf dem Bildschirm und entschärft sie rechtzeitig. Crewmates gewinnen, wenn alle Crew-Aufgaben erledigt oder alle Impostors eliminiert sind. Impostors gewinnen, wenn sie mindestens so viele sind wie die lebenden Crewmates oder eine Sabotage nicht rechtzeitig entschärft wird.'
      }
    ],
    reminder: 'Bleibt im vereinbarten Spielbereich, bewegt euch sicher und benutzt nur das vorher abgesprochene Eliminierungssignal.',
    language: 'Sprache'
  },
  en: {
    back: 'Back to the game',
    title: 'Among Us IRL',
    subtitle: 'Quick rules for new players',
    intro: 'Just like the video game, there are Crewmates and Impostors — but you complete tasks together at real locations and use your phone for roles, tasks, and meetings.',
    sections: [
      {
        title: '1. Join & start',
        body: 'Join on your phone with your name and the game code. When the gamemaster starts the round, only you can see your role and tasks. Keep your role secret.'
      },
      {
        title: '2. As a Crewmate',
        body: 'Go to the locations shown and complete your tasks. Depending on the task, confirm it on your phone, scan a QR code, or complete it at a tablet station. Every completed task adds to the crew’s shared progress.',
        image: '/app-icon.svg',
        imageAlt: 'Crewmate'
      },
      {
        title: '3. As an Impostor',
        body: 'Pretend to do tasks and eliminate Crewmates using the agreed game signal. The Kill button on your phone manages your cooldown; it does not eliminate anyone automatically. The affected Crewmate then taps “Mark me as eliminated”.',
        image: '/images/kill.png',
        imageAlt: 'Kill icon for the Impostor role'
      },
      {
        title: '4. Meetings & voting',
        body: 'Find a body or tap “Report” to call a meeting. Return to the agreed meeting point. After discussion, vote on your phone to eject someone — or skip the vote. Eliminated players cannot vote.',
        image: '/images/report.png',
        imageAlt: 'In-game report button'
      },
      {
        title: '5. Sabotage & winning',
        body: 'Impostors can trigger a sabotage. Follow the on-screen instructions and defuse it in time. Crewmates win by completing all crew tasks or eliminating all Impostors. Impostors win when they equal or outnumber the living Crewmates, or if a sabotage is not defused in time.'
      }
    ],
    reminder: 'Stay within the agreed play area, move safely, and only use the elimination signal agreed on before the game.',
    language: 'Language'
  }
}

export default function HowToPlay() {
  const [language, setLanguage] = useState('de')
  const content = copy[language]

  return (
    <Box lang={language} sx={{ width: '100%', maxWidth: 900, mx: 'auto', px: { xs: 0.5, sm: 2 }, py: { xs: 1, sm: 3 } }}>
      <Stack spacing={2.5}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
          <Button component={RouterLink} to="/" startIcon={<ArrowBackIcon />} color="inherit">
            {content.back}
          </Button>
          <Stack direction="row" spacing={1} alignItems="center" aria-label={content.language}>
            <Chip
              label="DE"
              clickable
              color={language === 'de' ? 'primary' : 'default'}
              variant={language === 'de' ? 'filled' : 'outlined'}
              onClick={() => setLanguage('de')}
              aria-pressed={language === 'de'}
            />
            <Chip
              label="EN"
              clickable
              color={language === 'en' ? 'primary' : 'default'}
              variant={language === 'en' ? 'filled' : 'outlined'}
              onClick={() => setLanguage('en')}
              aria-pressed={language === 'en'}
            />
          </Stack>
        </Stack>

        <Card
          variant="outlined"
          sx={{
            overflow: 'hidden',
            background: 'linear-gradient(115deg, rgba(229,57,53,0.16), rgba(0,188,212,0.08) 55%, rgba(255,255,255,0.02))'
          }}
        >
          <CardContent sx={{ p: { xs: 2, sm: 3 }, '&:last-child': { pb: { xs: 2, sm: 3 } } }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5} alignItems="center">
              <Box
                component="img"
                src="/app-icon.svg"
                alt="Among Us crewmate"
                sx={{
                  width: { xs: 76, sm: 100 },
                  height: { xs: 76, sm: 100 },
                  borderRadius: 3,
                  boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                  flexShrink: 0
                }}
              />
              <Box textAlign={{ xs: 'center', sm: 'left' }}>
                <Typography variant="h3" component="h1" fontWeight={800} sx={{ fontSize: { xs: '2rem', sm: '2.75rem' } }}>
                  {content.title}
                </Typography>
                <Typography variant="h6" color="text.secondary" sx={{ mt: 0.5 }}>
                  {content.subtitle}
                </Typography>
                <Typography sx={{ mt: 1.5 }}>
                  {content.intro}
                </Typography>
              </Box>
            </Stack>
          </CardContent>
        </Card>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 1.5 }}>
          {content.sections.map((section) => (
            <Card key={section.title} variant="outlined">
              <CardContent>
                <Stack direction={section.image ? { xs: 'column', sm: 'row' } : 'column'} spacing={1.5} alignItems={section.image ? { xs: 'stretch', sm: 'center' } : 'stretch'}>
                  <Box sx={{ flexGrow: 1 }}>
                    <Typography variant="h6" component="h2" fontWeight={700} gutterBottom>
                      {section.title}
                    </Typography>
                    <Typography color="text.secondary">{section.body}</Typography>
                  </Box>
                  {section.image && (
                    <Box
                      component="img"
                      src={section.image}
                      alt={section.imageAlt}
                      sx={{
                        width: { xs: '100%', sm: 100 },
                        height: { xs: 92, sm: 100 },
                        objectFit: 'contain',
                        bgcolor: '#fff',
                        borderRadius: 2,
                        alignSelf: { xs: 'center', sm: 'auto' },
                        flexShrink: 0
                      }}
                    />
                  )}
                </Stack>
              </CardContent>
            </Card>
          ))}
        </Box>

        <Divider />
        <Typography variant="body2" color="text.secondary" textAlign="center" sx={{ px: 1 }}>
          {content.reminder}
        </Typography>
      </Stack>
    </Box>
  )
}
