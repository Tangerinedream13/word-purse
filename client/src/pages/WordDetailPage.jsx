import { useState, useEffect } from "react"
import { useParams } from "react-router-dom"
import { Box, Container, Text, Flex, Grid, Spinner } from "@chakra-ui/react"
import { getWord, upvoteWord, listWords, canEdit } from "../api/words"
import WordCard from "../components/WordCard"
import ReportWord from "../components/ReportWord"
import Pronunciation from "../components/Pronunciation"
import { C, SERIF } from "../components/tokens"
import { Eyebrow, Ornament, SectionTitle, LuxButton, TextLink, CenteredMessage } from "../components/ui"

export default function WordDetailPage() {
  const { id } = useParams()
  // Tagged with the id it was fetched for, so a stale result never shows for a different word.
  const [result, setResult] = useState(null) // { id, word, error }
  const [voted, setVoted] = useState(false)
  const [upvoting, setUpvoting] = useState(false)
  const [more, setMore] = useState([])

  useEffect(() => {
    let ignore = false
    getWord(id)
      .then(w => { if (!ignore) setResult({ id, word: w, error: null }) })
      .catch(e => { if (!ignore) setResult({ id, word: null, error: e.message }) })
    return () => { ignore = true }
  }, [id])

  useEffect(() => {
    let ignore = false
    listWords({ limit: 4 })
      .then(d => { if (!ignore) setMore(d.words || []) })
      .catch(() => {})
    return () => { ignore = true }
  }, [])

  const loading = result?.id !== id
  const word = result?.word
  const error = result?.error
  const others = more.filter(w => w.id !== id).slice(0, 3)

  async function handleUpvote() {
    if (voted || upvoting) return
    setUpvoting(true)
    try {
      const updated = await upvoteWord(id)
      setResult({ id, word: updated, error: null })
      setVoted(true)
    } catch {
      // leave the count as is if the upvote fails
    } finally {
      setUpvoting(false)
    }
  }

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="60vh">
        <Spinner size="xl" color={C.orange} />
      </Flex>
    )
  }

  if (error || !word) {
    return (
      <CenteredMessage title="This word has gone missing from the purse." body="It may have been renamed, or never coined at all.">
        <LuxButton to="/">Back to the Collection</LuxButton>
      </CenteredMessage>
    )
  }

  const date = new Date(word.created_at).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric",
  })

  return (
    <Box>
      {/* Masthead */}
      <Box
        position="relative"
        overflow="hidden"
        bg={`linear-gradient(180deg, ${C.sand} 0%, ${C.cream} 100%)`}
        borderBottom={`1px solid ${C.line}`}
      >
        <Box position="absolute" inset="0" pointerEvents="none" bg="radial-gradient(ellipse 50% 70% at 50% 0%, rgba(255,255,255,0.7), transparent 70%)" />
        <Container maxW="960px" px={6} pt={{ base: 10, md: 12 }} pb={{ base: 14, md: 20 }} textAlign="center" position="relative">
          <Flex justify="center" align="center" gap={3} mb={{ base: 12, md: 16 }}>
            <TextLink to="/" color={C.cognac}>The Collection</TextLink>
            <Text color={C.gold} fontSize="0.7rem">/</Text>
            <Eyebrow color={C.choc} truncate maxW="50vw">{word.term}</Eyebrow>
          </Flex>

          <Box className="fade-up">
            <Eyebrow>An Invented Word</Eyebrow>
            <Text
              as="h1"
              fontFamily={SERIF}
              fontSize={{ base: "3.2rem", md: "5.4rem" }}
              fontWeight="700"
              lineHeight="1"
              letterSpacing="-0.01em"
              color={C.choc}
              mt={5}
              wordBreak="break-word"
            >
              {word.term}
            </Text>
            <Pronunciation text={word.pronunciation} size="lg" justify="center" mt={5} />
            <Ornament my={8} />
            <Eyebrow color={C.cognac} letterSpacing="0.22em" fontSize="0.68rem">
              Coined by <Box as="span" color={C.choc}>{word.submitted_by}</Box>
              <Box as="span" color={C.gold} mx={3}>✦</Box>
              {date}
            </Eyebrow>
          </Box>
        </Container>
      </Box>

      {/* Entry */}
      <Container maxW="740px" px={6} py={{ base: 14, md: 20 }}>
        {word.hidden && (
          <Box bg="#FFF4E6" borderLeft={`3px solid ${C.orange}`} px={5} py={4} mb={12}>
            <Text fontSize="0.92rem" color="#B05600">
              Hidden after visitor reports. Only you can see it. Review it on the <TextLink to="/admin" color="#B05600">admin page</TextLink>.
            </Text>
          </Box>
        )}
        <Eyebrow>Definition</Eyebrow>
        <Text className="drop-cap" fontSize={{ base: "1.12rem", md: "1.28rem" }} lineHeight="1.9" color={C.brown} mt={5}>
          {word.definition}
        </Text>

        {word.example_sentence && (
          <Box as="figure" textAlign="center" my={{ base: 14, md: 20 }} px={{ base: 0, md: 6 }}>
            <Text fontFamily={SERIF} fontSize="5.5rem" lineHeight="0.6" color={C.gold} opacity={0.7} aria-hidden="true">
              &ldquo;
            </Text>
            <Text as="blockquote" fontFamily={SERIF} fontStyle="italic" fontSize={{ base: "1.45rem", md: "1.85rem" }} lineHeight="1.5" color={C.saddle} mt={4}>
              {word.example_sentence}
            </Text>
            <Eyebrow as="figcaption" mt={7} color={C.cognac}>In a Sentence</Eyebrow>
          </Box>
        )}

        {word.origin_story && (
          <Box
            className="stitched"
            position="relative"
            bg={C.ivory}
            border={`1px solid ${C.line}`}
            boxShadow="0 18px 40px rgba(44,24,16,0.07)"
            px={{ base: 8, md: 12 }}
            py={{ base: 9, md: 11 }}
            mt={word.example_sentence ? 0 : 12}
          >
            <Eyebrow>The Origin Story</Eyebrow>
            <Text mt={4} fontSize="1.02rem" lineHeight="1.85" color={C.brown}>
              {word.origin_story}
            </Text>
          </Box>
        )}

        <Flex
          mt={{ base: 12, md: 14 }}
          pt={10}
          borderTop={`1px solid ${C.line}`}
          align="center"
          justify="space-between"
          wrap="wrap"
          gap={6}
        >
          <LuxButton
            variant={voted ? "outline" : "primary"}
            onClick={handleUpvote}
            disabled={voted || upvoting}
            _disabled={{ opacity: 1, cursor: "default" }}
          >
            ✦ {voted ? "Carried" : "Carry This Word"} &nbsp;·&nbsp; {word.upvotes}
          </LuxButton>
          <Flex gap={8} align="center">
            {canEdit(id) && <TextLink to={`/words/${id}/edit`}>Edit Entry</TextLink>}
            <TextLink to="/add">Coin Your Own</TextLink>
          </Flex>
        </Flex>

        <ReportWord key={id} wordId={id} />
      </Container>

      {others.length > 0 && (
        <Box bg={C.ivory} borderTop={`1px solid ${C.line}`} py={{ base: 16, md: 24 }}>
          <Container maxW="1200px" px={{ base: 5, md: 8 }}>
            <SectionTitle eyebrow="Keep Browsing" title="More from the Purse" />
            <Grid templateColumns={{ base: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" }} gap={{ base: 6, md: 8 }} mt={12}>
              {others.map(w => <WordCard key={w.id} word={w} />)}
            </Grid>
            <Flex justify="center" mt={12}>
              <LuxButton variant="outline" to="/">View the Full Collection</LuxButton>
            </Flex>
          </Container>
        </Box>
      )}
    </Box>
  )
}
