import { useState, useEffect } from "react"
import { Box, Container, Text, Flex, Input, Spinner, Stack } from "@chakra-ui/react"
import { Link } from "react-router-dom"
import { adminLogin, adminLogout, adminSession, listReports, keepWord, deleteWord } from "../api/words"
import { C, SERIF } from "../components/tokens"
import { Eyebrow, Ornament, LuxButton, Monogram, TextLink } from "../components/ui"

const clamp = lines => ({ display: "-webkit-box", WebkitLineClamp: lines, WebkitBoxOrient: "vertical", overflow: "hidden" })

function SignIn({ onSignedIn }) {
  const [key, setKey] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function submit(e) {
    e.preventDefault()
    if (!key.trim()) return
    setBusy(true)
    setError(null)
    try {
      await adminLogin(key.trim())
      setKey("")
      onSignedIn()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box as="form" onSubmit={submit}>
      <Input
        type="password"
        value={key}
        onChange={e => setKey(e.target.value)}
        placeholder="Paste your admin key"
        aria-label="Admin key"
        autoComplete="current-password"
        h="52px"
        textAlign="center"
        bg={C.cream}
        border={`1px solid ${C.line}`}
        borderRadius="0"
        color={C.choc}
        _placeholder={{ color: C.cognac, opacity: 0.5 }}
        _focus={{ outline: "none", borderColor: C.gold, boxShadow: "0 0 0 3px rgba(201,168,76,0.18)" }}
      />
      {error && <Text mt={3} fontSize="0.9rem" color="#B05600">{error}</Text>}
      <LuxButton type="submit" mt={6} w="100%" disabled={busy}>
        {busy ? "Signing in…" : "Sign In"}
      </LuxButton>
      <Text mt={5} fontSize="0.82rem" color={C.cognac} opacity={0.8}>
        Your key isn&rsquo;t stored in this browser. You get a secure sign-in that lasts 14 days.
      </Text>
    </Box>
  )
}

function ReportedWord({ word, onDone }) {
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)

  async function act(kind) {
    if (kind === "delete" && !window.confirm(`Delete “${word.term}” for good? This can't be undone.`)) return
    setBusy(kind)
    setError(null)
    try {
      await (kind === "keep" ? keepWord(word.id) : deleteWord(word.id))
      onDone(word.id)
    } catch (err) {
      setError(err.message)
      setBusy(null)
    }
  }

  return (
    <Box bg={C.ivory} border={`1px solid ${C.line}`} px={{ base: 6, md: 8 }} py={7} textAlign="left">
      <Flex justify="space-between" align="baseline" gap={4} wrap="wrap">
        <Link to={`/words/${word.id}`} style={{ textDecoration: "none" }}>
          <Text fontFamily={SERIF} fontSize="1.6rem" fontWeight="700" color={C.choc} _hover={{ color: C.orange }}>
            {word.term}
          </Text>
        </Link>
        <Flex gap={3} align="center">
          {word.hidden && (
            <Eyebrow fontSize="0.6rem" color="#B05600" bg="#FFF4E6" px={2.5} py={1}>Hidden</Eyebrow>
          )}
          <Eyebrow fontSize="0.6rem" color={C.cognac}>
            {word.report_count} {word.report_count === 1 ? "report" : "reports"}
          </Eyebrow>
        </Flex>
      </Flex>
      <Text fontSize="0.8rem" color={C.cognac} mt={1}>Coined by {word.submitted_by}</Text>
      <Text fontSize="0.95rem" color={C.brown} lineHeight="1.7" mt={4} style={clamp(3)}>{word.definition}</Text>

      {word.reasons.length > 0 && (
        <Stack gap={1.5} mt={5} pl={4} borderLeft={`2px solid ${C.gold}`}>
          {word.reasons.slice(0, 5).map((r, i) => (
            <Text key={i} fontFamily={SERIF} fontStyle="italic" fontSize="0.95rem" color={C.saddle}>&ldquo;{r}&rdquo;</Text>
          ))}
        </Stack>
      )}

      {error && <Text mt={4} fontSize="0.88rem" color="#B05600">{error}</Text>}
      <Flex mt={6} gap={3} justify="flex-end" wrap="wrap">
        <LuxButton variant="outline" py="0.75rem" onClick={() => act("keep")} disabled={Boolean(busy)}>
          {busy === "keep" ? "Keeping…" : word.hidden ? "Keep & Unhide" : "Keep"}
        </LuxButton>
        <LuxButton py="0.75rem" onClick={() => act("delete")} disabled={Boolean(busy)}>
          {busy === "delete" ? "Deleting…" : "Delete"}
        </LuxButton>
      </Flex>
    </Box>
  )
}

function ReviewQueue() {
  const [words, setWords] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let ignore = false
    listReports()
      .then(w => { if (!ignore) setWords(w) })
      .catch(e => { if (!ignore) setError(e.message) })
    return () => { ignore = true }
  }, [])

  if (error) return <Text color="#B05600">{error}</Text>
  if (!words) return <Flex justify="center" py={10}><Spinner color={C.orange} /></Flex>
  if (words.length === 0) {
    return (
      <Text fontFamily={SERIF} fontStyle="italic" fontSize="1.15rem" color={C.cognac} py={6}>
        ✦ No reports. The purse is in good order.
      </Text>
    )
  }
  return (
    <Stack gap={5}>
      {words.map(w => (
        <ReportedWord key={w.id} word={w} onDone={id => setWords(ws => ws.filter(x => x.id !== id))} />
      ))}
    </Stack>
  )
}

// Unlisted page for the site owner: sign in with the admin key, then review
// reported words. Signed in, every word also shows an Edit link.
export default function AdminPage() {
  const [status, setStatus] = useState("checking") // checking | signedOut | signedIn

  useEffect(() => {
    adminSession()
      .then(admin => setStatus(admin ? "signedIn" : "signedOut"))
      .catch(() => setStatus("signedOut"))
  }, [])

  async function signOut() {
    await adminLogout().catch(() => {})
    setStatus("signedOut")
  }

  const signedIn = status === "signedIn"

  return (
    <Box bg={`linear-gradient(180deg, ${C.sand} 0%, ${C.cream} 70%)`}>
      <Container maxW={signedIn ? "820px" : "560px"} px={5} py={{ base: 16, md: 24 }}>
        <Box
          className="stitched fade-up"
          position="relative"
          bg={C.ivory}
          border={`1px solid ${C.line}`}
          boxShadow="0 24px 50px rgba(44,24,16,0.08)"
          px={{ base: 7, md: 12 }}
          py={{ base: 12, md: 14 }}
          textAlign="center"
        >
          <Box display="inline-block"><Monogram size={58} /></Box>
          <Eyebrow mt={6}>The Owner&rsquo;s Clasp</Eyebrow>
          <Text as="h1" fontFamily={SERIF} fontSize={{ base: "2.2rem", md: "2.6rem" }} color={C.choc} mt={3}>
            {signedIn ? <>Review <em>Queue</em></> : <>Admin <em>Sign-In</em></>}
          </Text>
          <Ornament my={6} width="70px" />

          {status === "checking" && <Flex justify="center" py={6}><Spinner color={C.orange} /></Flex>}

          {status === "signedOut" && (
            <>
              <Text fontSize="0.95rem" lineHeight="1.8" color={C.cognac} mb={9}>
                Sign in to review reported words. Every word in the purse also gets an Edit link.
              </Text>
              <SignIn onSignedIn={() => setStatus("signedIn")} />
            </>
          )}

          {signedIn && (
            <>
              <Text fontSize="0.95rem" lineHeight="1.8" color={C.cognac} mb={10}>
                Words visitors have reported. A word is hidden automatically once three different
                people report it. <strong>Keep</strong> clears its reports and shows it again; <strong>Delete</strong> removes it.
              </Text>
              <ReviewQueue />
              <Flex mt={12} pt={8} borderTop={`1px solid ${C.line}`} justify="space-between" align="center" wrap="wrap" gap={4}>
                <TextLink to="/" color={C.cognac}>Back to the Purse</TextLink>
                <LuxButton variant="outline" py="0.75rem" onClick={signOut}>Sign Out</LuxButton>
              </Flex>
            </>
          )}
        </Box>
      </Container>
    </Box>
  )
}
