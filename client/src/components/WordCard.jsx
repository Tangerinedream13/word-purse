import { Box, Text, Flex, Button } from "@chakra-ui/react"
import { Link } from "react-router-dom"
import { useState } from "react"
import { upvoteWord } from "../api/words"
import { C, SERIF } from "./tokens"
import { Eyebrow } from "./ui"
import Pronunciation from "./Pronunciation"

const clamp = lines => ({
  display: "-webkit-box",
  WebkitLineClamp: lines,
  WebkitBoxOrient: "vertical",
  overflow: "hidden",
})

export default function WordCard({ word, onUpvote }) {
  const [upvoting, setUpvoting] = useState(false)
  const [localUpvotes, setLocalUpvotes] = useState(word.upvotes)
  const [voted, setVoted] = useState(false)

  async function handleUpvote(e) {
    e.preventDefault()
    if (voted || upvoting) return
    setUpvoting(true)
    try {
      // The server counts one carry per visitor per word per day, so show its count.
      const updated = await upvoteWord(word.id)
      setLocalUpvotes(updated.upvotes)
      setVoted(true)
      onUpvote?.()
    } catch {
      // silent fail
    } finally {
      setUpvoting(false)
    }
  }

  return (
    <Link to={`/words/${word.id}`} style={{ textDecoration: "none", display: "block", height: "100%" }}>
      <Box
        className="lux-card"
        position="relative"
        bg={C.ivory}
        border={`1px solid ${C.line}`}
        boxShadow="0 1px 2px rgba(44,24,16,0.04)"
        px={{ base: 7, md: 8 }}
        py={{ base: 7, md: 9 }}
        h="100%"
        display="flex"
        flexDirection="column"
        _hover={{
          transform: "translateY(-5px)",
          boxShadow: "0 22px 44px rgba(44,24,16,0.13)",
          borderColor: C.gold,
        }}
      >
        <Flex justify="space-between" align="center" gap={3} mb={6}>
          <Eyebrow fontSize="0.6rem" color={C.cognac} truncate>
            Coined by {word.submitted_by}
          </Eyebrow>
          <Button
            onClick={handleUpvote}
            disabled={voted || upvoting}
            aria-label={`Carry ${word.term}`}
            flexShrink={0}
            h="28px"
            minW="auto"
            px={3}
            borderRadius="full"
            border={`1px solid ${voted ? C.orange : C.line}`}
            bg={voted ? "#FFF4E6" : "transparent"}
            color={voted ? C.orange : C.cognac}
            fontSize="0.72rem"
            fontWeight="700"
            letterSpacing="0.06em"
            _hover={{ borderColor: C.orange, color: C.orange }}
            _disabled={{ opacity: 1, cursor: "default" }}
          >
            ✦ {localUpvotes}
          </Button>
        </Flex>

        <Text as="h3" fontFamily={SERIF} fontSize="1.9rem" fontWeight="700" lineHeight="1.1" color={C.choc} wordBreak="break-word">
          {word.term}
        </Text>
        <Pronunciation text={word.pronunciation} size="sm" withAudio={false} mt={1.5} />

        <Box className="card-rule" w="36px" h="2px" bg={C.orange} my={5} />

        <Text fontSize="0.95rem" color={C.brown} lineHeight="1.75" flex="1" style={clamp(3)}>
          {word.definition}
        </Text>

        {word.example_sentence && (
          <Text fontFamily={SERIF} fontStyle="italic" fontSize="1rem" color={C.saddle} lineHeight="1.6" mt={4} style={clamp(2)}>
            &ldquo;{word.example_sentence}&rdquo;
          </Text>
        )}

        <Eyebrow mt={7} pt={5} borderTop={`1px solid ${C.line}`} fontSize="0.64rem" color={C.orange}>
          Read the Entry &rarr;
        </Eyebrow>
      </Box>
    </Link>
  )
}
