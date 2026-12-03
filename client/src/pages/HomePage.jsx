import { useState, useEffect, useCallback } from "react"
import { Box, Container, Flex, Text, Grid, Button, Spinner } from "@chakra-ui/react"
import { listWords, searchWords } from "../api/words"
import WordCard from "../components/WordCard"
import SearchBar from "../components/SearchBar"
import PurseIllustration from "../components/PurseIllustration"
import Pronunciation from "../components/Pronunciation"
import { C, SERIF } from "../components/tokens"
import { Eyebrow, Ornament, SectionTitle, LuxButton } from "../components/ui"

const TENETS = [
  { title: "Entirely Original", body: "Every word is invented by a real person." },
  { title: "Always Tasteful", body: "Clever and cheeky, never crude." },
  { title: "Free to Carry", body: "No account needed. Coin, define, share." },
]

function Hero() {
  return (
    <Box
      as="section"
      position="relative"
      overflow="hidden"
      bg="linear-gradient(135deg, #F19A3C 0%, #E8841A 42%, #D06F18 100%)"
      color={C.cream}
    >
      {/* Lacquer sheen */}
      <Box
        position="absolute"
        inset="0"
        pointerEvents="none"
        bg="radial-gradient(ellipse 55% 85% at 18% -10%, rgba(255,255,255,0.28), transparent 60%), radial-gradient(ellipse 40% 60% at 95% 110%, rgba(90,30,0,0.25), transparent 70%)"
      />
      <Container maxW="1200px" px={{ base: 6, md: 8 }} py={{ base: 16, md: 24 }} position="relative">
        <Grid templateColumns={{ base: "1fr", md: "1.15fr 0.85fr" }} gap={{ base: 14, md: 16 }} alignItems="center">
          <Box className="fade-up" textAlign={{ base: "center", md: "left" }}>
            <Eyebrow color="rgba(255,253,249,0.88)">Est. 2026 &nbsp;·&nbsp; A House of Invented Words</Eyebrow>
            <Text
              as="h1"
              fontFamily={SERIF}
              fontSize={{ base: "3.1rem", md: "4.8rem" }}
              fontWeight="700"
              lineHeight="1.02"
              letterSpacing="-0.01em"
              mt={6}
              mb={7}
              textShadow="0 2px 18px rgba(120,42,0,0.25)"
            >
              Words worth{" "}
              <Box as="em" fontStyle="italic" fontWeight="400">carrying.</Box>
            </Text>
            <Text
              fontSize={{ base: "1.05rem", md: "1.15rem" }}
              lineHeight="1.85"
              maxW="470px"
              mx={{ base: "auto", md: "0" }}
              color="rgba(255,253,249,0.93)"
              mb={10}
            >
              Part dictionary, part idea archive, part community bookshelf. A finely made home
              for the words you invented and can&rsquo;t stop using.
            </Text>
            <Flex gap={4} wrap="wrap" justify={{ base: "center", md: "flex-start" }}>
              <LuxButton variant="cream" to="/add">Coin a Word</LuxButton>
              <LuxButton variant="outlineLight" href="#collection">Browse the Collection</LuxButton>
            </Flex>
          </Box>

          <Flex justify="center" className="fade-up-2">
            <Flex
              position="relative"
              w={{ base: "290px", md: "420px" }}
              h={{ base: "290px", md: "420px" }}
              borderRadius="full"
              align="center"
              justify="center"
              bg="radial-gradient(circle at 35% 28%, #FFFFFF 0%, #FAF6EE 45%, #EFDFC2 100%)"
              boxShadow="0 34px 70px rgba(110,45,0,0.38), inset 0 -10px 30px rgba(201,168,76,0.25)"
            >
              <Box position="absolute" inset="14px" borderRadius="full" border="1px dashed rgba(201,168,76,0.85)" />
              <Box w="68%" mt="-4%">
                <PurseIllustration size="100%" />
              </Box>
            </Flex>
          </Flex>
        </Grid>
      </Container>
      {/* Chocolate band with gold hairline, like a ribboned box */}
      <Box h="12px" bg={C.choc} borderTop={`1px solid ${C.gold}`} position="relative" />
    </Box>
  )
}

function Tenets() {
  return (
    <Box bg={C.ivory} borderBottom={`1px solid ${C.line}`}>
      <Container maxW="1200px" px={{ base: 6, md: 8 }} py={{ base: 9, md: 11 }}>
        <Grid templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }} gap={{ base: 7, md: 0 }}>
          {TENETS.map((t, i) => (
            <Box
              key={t.title}
              textAlign="center"
              px={8}
              borderLeft={{ base: "none", md: i ? `1px solid ${C.line}` : "none" }}
            >
              <Text color={C.gold} fontSize="0.8rem" mb={2}>✦</Text>
              <Text fontFamily={SERIF} fontStyle="italic" fontSize="1.3rem" color={C.choc}>{t.title}</Text>
              <Text fontSize="0.88rem" color={C.cognac} mt={1.5}>{t.body}</Text>
            </Box>
          ))}
        </Grid>
      </Container>
    </Box>
  )
}

function FeaturedWord({ word }) {
  return (
    <Container maxW="1200px" px={{ base: 5, md: 8 }} pt={{ base: 16, md: 24 }}>
      <Grid
        templateColumns={{ base: "1fr", md: "5fr 7fr" }}
        bg={C.ivory}
        border={`1px solid ${C.line}`}
        boxShadow="0 30px 60px rgba(44,24,16,0.10)"
      >
        <Flex
          className="stitched-dark"
          position="relative"
          direction="column"
          justify="center"
          bg="linear-gradient(155deg, #43281B 0%, #2C1810 60%, #1E110B 100%)"
          color={C.cream}
          px={{ base: 9, md: 12 }}
          py={{ base: 14, md: 16 }}
          textAlign={{ base: "center", md: "left" }}
        >
          <Eyebrow>The Word of the Moment</Eyebrow>
          <Text fontFamily={SERIF} fontStyle="italic" fontSize={{ base: "2.7rem", md: "3.5rem" }} lineHeight="1.05" mt={5} wordBreak="break-word">
            {word.term}
          </Text>
          <Pronunciation text={word.pronunciation} color={C.goldLight} mt={4} justify={{ base: "center", md: "flex-start" }} />
          <Eyebrow mt={7} color={C.goldLight} fontSize="0.64rem">
            ✦ Carried {word.upvotes} {word.upvotes === 1 ? "time" : "times"}
          </Eyebrow>
        </Flex>

        <Box px={{ base: 8, md: 14 }} py={{ base: 10, md: 14 }}>
          <Eyebrow>Definition</Eyebrow>
          <Text className="drop-cap" fontSize={{ base: "1.05rem", md: "1.15rem" }} lineHeight="1.9" color={C.brown} mt={5}>
            {word.definition}
          </Text>
          {word.example_sentence && (
            <Text fontFamily={SERIF} fontStyle="italic" fontSize="1.15rem" lineHeight="1.65" color={C.saddle} mt={7} pl={5} borderLeft={`2px solid ${C.gold}`}>
              &ldquo;{word.example_sentence}&rdquo;
            </Text>
          )}
          <Flex mt={10} align="center" justify="space-between" wrap="wrap" gap={5}>
            <Text fontSize="0.88rem" color={C.cognac}>
              Coined by <Box as="strong" color={C.choc}>{word.submitted_by}</Box>
            </Text>
            <LuxButton variant="outline" to={`/words/${word.id}`}>Read the Entry</LuxButton>
          </Flex>
        </Box>
      </Grid>
    </Container>
  )
}

function Invitation() {
  return (
    <Box as="section" position="relative" overflow="hidden" bg={C.choc} mt={{ base: 20, md: 28 }}>
      <Box position="absolute" inset="0" pointerEvents="none" bg="radial-gradient(ellipse 50% 90% at 50% 120%, rgba(201,168,76,0.22), transparent 70%)" />
      <Container maxW="760px" px={6} py={{ base: 18, md: 24 }} textAlign="center" position="relative">
        <Eyebrow>An Invitation</Eyebrow>
        <Text fontFamily={SERIF} fontSize={{ base: "2.3rem", md: "3.2rem" }} lineHeight="1.15" color={C.cream} mt={5}>
          Have a word nobody else{" "}
          <Box as="em" fontStyle="italic" color={C.goldLight}>knows?</Box>
        </Text>
        <Ornament my={7} />
        <Text color="rgba(250,246,238,0.75)" fontSize="1.02rem" lineHeight="1.8" maxW="500px" mx="auto" mb={10}>
          Give it a definition, a sentence and a story, then let the rest of us carry it around.
        </Text>
        <LuxButton to="/add">Coin Your Word</LuxButton>
      </Container>
    </Box>
  )
}

const pagerStyle = {
  variant: "ghost",
  color: C.choc,
  fontSize: "0.7rem",
  fontWeight: "700",
  letterSpacing: "0.22em",
  textTransform: "uppercase",
  borderRadius: "0",
  _hover: { color: C.orange, bg: "transparent" },
}

export default function HomePage() {
  const [words, setWords] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const limit = 12

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      if (query.trim()) {
        const data = await searchWords(query.trim())
        setWords(data.words || [])
        setTotal(data.words?.length || 0)
      } else {
        const data = await listWords({ page, limit })
        setWords(data.words || [])
        setTotal(data.total || 0)
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [query, page])

  useEffect(() => {
    const t = setTimeout(load, query ? 300 : 0)
    return () => clearTimeout(t)
  }, [load, query])

  useEffect(() => {
    setPage(1)
  }, [query])

  const totalPages = Math.ceil(total / limit)
  const featured = !query && page === 1 && words.length >= 3
    ? words.reduce((best, w) => (w.upvotes > best.upvotes ? w : best))
    : null

  return (
    <Box>
      <Hero />
      <Tenets />
      {featured && <FeaturedWord word={featured} />}

      <Container
        id="collection"
        maxW="1200px"
        px={{ base: 5, md: 8 }}
        pt={{ base: 16, md: 24 }}
        scrollMarginTop="90px"
      >
        <SectionTitle
          eyebrow="Browse the Purse"
          title={query ? <>Results for <em>&ldquo;{query}&rdquo;</em></> : "The Collection"}
          subtitle={loading ? " " : `${total} ${total === 1 ? "word" : "words"} ${query ? "found" : "and counting"}`}
        />

        <Box maxW="460px" mx="auto" mt={10} mb={{ base: 10, md: 14 }}>
          <SearchBar value={query} onChange={setQuery} />
        </Box>

        {loading ? (
          <Flex justify="center" py={20}>
            <Spinner size="lg" color={C.orange} />
          </Flex>
        ) : error ? (
          <Box textAlign="center" py={16}>
            <Text fontFamily={SERIF} fontStyle="italic" fontSize="1.3rem" color={C.saddle}>
              The purse is closed for a moment. Please try again shortly.
            </Text>
          </Box>
        ) : words.length === 0 ? (
          <Box className="stitched" position="relative" textAlign="center" py={20} px={6} bg={C.ivory} border={`1px solid ${C.line}`}>
            <Text fontFamily={SERIF} fontSize="1.7rem" color={C.choc} mb={2}>
              {query ? "Nothing in the purse matches." : "The purse is empty."}
            </Text>
            <Text fontSize="0.95rem" color={C.cognac} mb={8}>
              {query ? "Try another search." : "Be the first to coin a word."}
            </Text>
            {!query && <LuxButton to="/add">Coin a Word</LuxButton>}
          </Box>
        ) : (
          <Grid templateColumns={{ base: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" }} gap={{ base: 6, md: 8 }}>
            {words.map(w => (
              <WordCard key={w.id} word={w} onUpvote={load} />
            ))}
          </Grid>
        )}

        {!query && totalPages > 1 && (
          <Flex justify="center" align="center" gap={6} mt={14}>
            <Button {...pagerStyle} onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
              &larr; Previous
            </Button>
            <Text fontFamily={SERIF} fontStyle="italic" color={C.cognac}>
              Page {page} of {totalPages}
            </Text>
            <Button {...pagerStyle} onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
              Next &rarr;
            </Button>
          </Flex>
        )}
      </Container>

      <Invitation />
    </Box>
  )
}
